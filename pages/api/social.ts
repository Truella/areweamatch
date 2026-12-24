import type { NextApiRequest, NextApiResponse } from "next";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { query as db } from "../../lib/db";
export const config = { api: { bodyParser: { sizeLimit: "64kb" } } };
function check(ok: any, status = 400) {
  if (!ok) throw status;
}
function str(x: any, max = 120, min = 1) {
  check(typeof x === "string" && x.trim().length >= min && x.length <= max);
  return x.trim();
}
function id(x: any) {
  check(
    typeof x === "string" &&
      /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x),
  );
  return x;
}
function choices(a: any, n: number) {
  check(
    Array.isArray(a) && a.length === n && a.every((i) => [0, 1, 2].includes(i)),
  );
}
function validate(b: any) {
  check(
    Number.isInteger(b.threshold) && b.threshold >= 1 && b.threshold <= 100,
  );
  check(Array.isArray(b.items) && b.items.length >= 1 && b.items.length <= 50);
  return {
    title: str(b.title, 80),
    description: str(b.description, 300, 0),
    threshold: b.threshold,
    items: b.items.map((q: any) => {
      choices([q.key], 1);
      check(
        [1, 2, 3].includes(q.weight) &&
          Array.isArray(q.options) &&
          q.options.length === 3,
      );
      const options = q.options.map((v: any) => str(v));
      check(new Set(options).size === 3);
      return {
        prompt: str(q.prompt, 200),
        options,
        key: q.key,
        weight: q.weight,
      };
    }),
  };
}
const rates = new Map<string, number>();
setInterval(() => rates.clear(), 60000).unref();
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  const send = (x: any) => res.status(200).json(x);
  try {
    let b = req.body;
    if (req.query.op === "classic") {
      const pair = req.query.pair;
      await db("delete from classic where created<now()-interval '7 days'");
      if (req.method === "POST") {
        if (typeof b === "string") b = JSON.parse(b);
        choices(b, 10);
        if (!pair) {
          const key = randomUUID();
          await db("insert into classic(id,a) values($1,$2)", [
            key,
            JSON.stringify(b),
          ]);
          return send({ id: key });
        }
        check(
          (
            await db(
              "update classic set b=$1 where id=$2 and b is null returning id",
              [JSON.stringify(b), id(pair)],
            )
          ).length,
          409,
        );
      }
      const [row] = await db("select a,b from classic where id=$1", [id(pair)]);
      check(row, 404);
      return send(row.b ? row : { waiting: true });
    }
    check(
      req.method === "POST" &&
        req.headers["content-type"] === "application/json",
    );
    const { op } = b;
    const ip = String(req.headers["x-real-ip"] || req.socket.remoteAddress);
    rates.set(ip, (rates.get(ip) || 0) + 1);
    check(rates.get(ip)! <= 120, 429);
    if (op === "report") {
      await db("insert into reports(id,quiz,reason) values($1,$2,$3)", [
        randomUUID(),
        id(b.id),
        str(b.reason, 500),
      ]);
      return send({});
    }
    if (op === "open" || op === "answer") {
      const [q] = await db(
        "select q.*,p.name,p.photo,p.bio from quizzes q join profiles p on p.id=q.owner_id where q.id=$1 and active",
        [id(b.id)],
      );
      check(q, 404);
      const { items, title, description, threshold } = q.spec;
      if (op === "open") {
        await db("update quizzes set views=views+1 where id=$1", [q.id]);
        return send({
          title,
          description,
          threshold,
          name: q.name,
          bio: q.bio,
          photo: q.photo,
          revision: q.revision,
          items: items.map(({ prompt, options }: any) => ({ prompt, options })),
        });
      }
      check(b.adult === true && b.consent === true);
      choices(b.answers, items.length);
      let total = 0,
        earned = 0;
      items.forEach((x: any, i: number) => {
        total += x.weight;
        if (x.key === b.answers[i]) earned += x.weight;
      });
      const score = Math.round((100 * earned) / total),
        matched = score >= threshold,
        receipt = randomUUID();
      const rows = await db(
        "insert into responses(id,quiz,nickname,answers,snapshot,score,matched) select $1,id,$2,$3::jsonb,spec,$4,$5 from quizzes where id=$6 and active and revision=$7 returning id",
        [
          receipt,
          str(b.nickname, 40),
          JSON.stringify(b.answers),
          score,
          matched,
          q.id,
          b.revision,
        ],
      );
      check(rows.length, 409);
      return send({ score, matched, receipt });
    }
    if (op === "contact" || op === "withdraw") {
      const receipt = id(b.receipt);
      if (op === "withdraw")
        await db("delete from responses where id=$1", [receipt]);
      else {
        check(b.adult === true && b.consent === true);
        check(
          (
            await db(
              "update responses set contact=$1 where id=$2 and matched and contact is null returning id",
              [str(b.contact, 400), receipt],
            )
          ).length,
          403,
        );
      }
      return send({});
    }
    const token = req.headers.authorization?.split(" ")[1];
    check(token, 401);
    let uid: string;
    if (
      process.env.NODE_ENV === "development" &&
      process.env.LOCAL_DEMO === "1" &&
      !process.env.DATABASE_URL
    )
      uid = id(token);
    else {
      const client = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      );
      const { data } = await client.auth.getUser(token);
      check(data.user, 401);
      uid = data.user!.id;
    }
    if (op === "dashboard") {
      const [profile] = await db(
        "select name,bio,photo from profiles where id=$1",
        [uid],
      );
      const quizzes = await db(
        "select * from quizzes where owner_id=$1 order by created desc",
        [uid],
      );
      const responses = await db(
        "select r.* from responses r join quizzes q on q.id=r.quiz where q.owner_id=$1 order by r.created desc",
        [uid],
      );
      return send({ profile, quizzes, responses });
    }
    if (op === "profile") {
      check(b.adult === true);
      const photo = str(b.photo, 500, 0);
      check(
        !photo ||
          photo.startsWith(
            process.env.NEXT_PUBLIC_SUPABASE_URL +
              "/storage/v1/object/public/avatars/" +
              uid +
              "/",
          ) ||
          ["🌻", "🍒", "🌙", "🪴"].includes(photo),
      );
      await db(
        "insert into profiles values($1,$2,$3,$4) on conflict(id) do update set name=$2,bio=$3,photo=$4",
        [uid, str(b.name, 40), str(b.bio, 180, 0), photo],
      );
    } else if (op === "save") {
      const spec = JSON.stringify(validate(b));
      if (b.id)
        check(
          (
            await db(
              "update quizzes set spec=$1,revision=revision+1 where id=$2 and owner_id=$3 returning id",
              [spec, id(b.id), uid],
            )
          ).length,
          403,
        );
      else
        await db("insert into quizzes(id,owner_id,spec) values($1,$2,$3)", [
          randomUUID(),
          uid,
          spec,
        ]);
    } else if (op === "removeResponse")
      await db(
        "delete from responses where id=$1 and quiz in (select id from quizzes where owner_id=$2)",
        [id(b.id), uid],
      );
    else if (op === "toggle" || op === "delete")
      await db(
        (op === "toggle"
          ? "update quizzes set active=not active"
          : "delete from quizzes") + " where id=$1 and owner_id=$2",
        [id(b.id), uid],
      );
    else throw 400;
    send({});
  } catch (e) {
    const status = typeof e === "number" ? e : 500;
    res
      .status(status)
      .json({
        error:
          (
            {
              400: "Check all fields and use three different options.",
              401: "Sign in again.",
              403: "Access denied.",
              404: "Quiz unavailable or paused.",
              409: "Quiz changed. Reload before answering.",
              429: "Please try again in a minute.",
            } as any
          )[status] || "Service unavailable. Check database configuration.",
      });
  }
}

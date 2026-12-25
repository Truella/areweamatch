import type { NextApiRequest, NextApiResponse } from "next";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { query as db, demo, required } from "../../lib/db";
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
      if (req.method === "POST") {
        if (typeof b === "string") b = JSON.parse(b);
        choices(b, 10);
        if (!pair) {
          const key = randomUUID();
          await db("classicCreate", { id: key, answers: b });
          return send({ id: key });
        }
        const row = await db("classicJoin", { id: id(pair), answers: b });
        check(row, 409);
        return send(row);
      }
      const row = await db("classicRead", { id: id(pair) });
      check(row, 404);
      return send(row);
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
      await db("report", { id: id(b.id), reason: str(b.reason, 500) });
      return send({});
    }
    if (op === "open" || op === "answer") {
      const quizId = id(b.id);
      const q = await db(op === "open" ? "open" : "score", { id: quizId });
      check(q, 404);
      const { items, title, description, threshold } = q.spec;
      if (op === "open") {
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
      check(b.revision === q.revision, 409);
      check(
        await db("answer", {
          id: quizId,
          receipt,
          nickname: str(b.nickname, 40),
          answers: b.answers,
          score,
          matched,
          revision: q.revision,
        }),
        409,
      );
      return send({ score, matched, receipt });
    }
    if (op === "contact" || op === "withdraw") {
      const receipt = id(b.receipt);
      if (op === "withdraw") await db("withdraw", { id: receipt });
      else {
        check(b.adult === true && b.consent === true);
        check(
          await db("contact", { id: receipt, contact: str(b.contact, 400) }),
          403,
        );
      }
      return send({});
    }
    const token = req.headers.authorization?.split(" ")[1];
    check(token, 401);
    let uid: string;
    if (demo) uid = id(token);
    else {
      const client = createClient(
        required("NEXT_PUBLIC_SUPABASE_URL"),
        required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
      );
      const { data, error } = await client.auth.getUser(token);
      if (error && (!error.status || error.status >= 500)) throw error;
      check(data.user, 401);
      uid = data.user!.id;
    }
    if (op === "dashboard") return send(await db("dashboard", { uid }));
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
      await db("profile", {
        uid,
        name: str(b.name, 40),
        bio: str(b.bio, 180, 0),
        photo,
      });
    } else if (op === "save") {
      const spec = validate(b);
      if (b.id) check(await db("edit", { uid, id: id(b.id), spec }), 403);
      else await db("create", { uid, id: randomUUID(), spec });
    } else if (op === "removeResponse" || op === "toggle" || op === "delete")
      await db(op, { uid, id: id(b.id) });
    else throw 400;
    send({});
  } catch (e) {
    const status = typeof e === "number" ? e : 500;
    if (status === 500) {
      const failure = e as { code?: string; status?: number; action?: string };
      console.error("Quiz API failure", {
        action: failure?.action,
        code: failure?.code || "UNEXPECTED",
        status: failure?.status,
      });
    }
    res.status(status).json({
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

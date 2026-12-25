import { destination, networks } from "../../lib/contact";
import {
  scale,
  valid,
  agreement,
  themes,
  slugPattern,
} from "../../lib/formats";
import { serviceClient } from "../../lib/db";
async function alertCreator(uid: string, receipt: string) {
  if (demo || !process.env.RESEND_API_KEY || !process.env.MATCH_FROM) return;
  try {
    const { data } = await serviceClient().auth.admin.getUserById(uid);
    if (!data.user?.email_confirmed_at || !data.user.email) return;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(4000),
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": receipt,
      },
      body: JSON.stringify({
        from: process.env.MATCH_FROM,
        to: data.user.email,
        subject: "You have a new match",
        text: "Someone matched with your quiz. Open your Are We a Match? dashboard to see the response.",
      }),
    });
    if (!response.ok) console.warn("Match email unavailable", response.status);
  } catch {
    console.warn("Match email unavailable");
  }
}
import type { NextApiRequest, NextApiResponse } from "next";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { query as db, demo, required } from "../../lib/db";
export const config = { api: { bodyParser: { sizeLimit: "160kb" } } };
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
function slug(x: any) {
  check(typeof x === "string" && slugPattern.test(x));
  return x;
}
function weight(n: number) {
  check([1, 2, 3].includes(n));
  return n;
}
function validate(b: any) {
  const mode = b.mode ?? "dating";
  check(["dating", "friendship", "bestie"].includes(mode));
  check(
    Number.isInteger(b.threshold) && b.threshold >= 1 && b.threshold <= 100,
  );
  check(Array.isArray(b.items) && b.items.length >= 1 && b.items.length <= 50);
  return {
    mode,
    // A new board on each save prevents scores from different revisions mixing.
    board: mode === "bestie" && b.leaderboard === true ? randomUUID() : null,
    slug: b.slug ? slug(b.slug) : null,
    listed: b.listed === true,
    theme: themes.includes(b.theme) ? b.theme : "Rose",
    title: str(b.title, 80),
    description: str(b.description, 300, 0),
    threshold: b.threshold,
    items: b.items.map((q: any) => {
      const kind = q.kind ?? "single";
      check(valid(kind, q.key));
      if (kind === "scale")
        return {
          kind,
          prompt: str(q.prompt, 200),
          options: scale,
          key: q.key,
          weight: weight(q.weight),
        };
      check(
        [1, 2, 3].includes(q.weight) &&
          Array.isArray(q.options) &&
          q.options.length === 3,
      );
      const options = q.options.map((v: any) => str(v));
      check(new Set(options).size === 3);
      return {
        kind,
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
    if (op === "open" || op === "answer" || op === "leaders") {
      const quizId = id(b.id);
      const q = await db(op === "open" ? "open" : "score", { id: quizId });
      check(q, 404);
      const { items, title, description, threshold } = q.spec;
      const mode = q.spec.mode || "dating";
      const board = mode === "bestie" ? q.spec.board : null;
      if (op === "leaders") {
        check(board && q.revision === b.revision, 404);
        return send({ leaders: await db("leaders", { id: quizId, board }) });
      }
      if (op === "open") {
        return send({
          mode,
          leaderboard: Boolean(board),
          theme: q.spec.theme || "Rose",
          title,
          description,
          threshold,
          name: q.name,
          bio: q.bio,
          photo: q.photo,
          revision: q.revision,
          items: items.map(({ prompt, options, kind }: any) => ({
            prompt,
            options,
            kind: kind || "single",
          })),
        });
      }
      check(b.adult === true && b.consent === true);
      check(b.revision === q.revision, 409);
      check(Array.isArray(b.answers) && b.answers.length === items.length);
      let total = 0,
        earned = 0;
      items.forEach((x: any, i: number) => {
        total += x.weight;
        check(valid(x.kind ?? "single", b.answers[i]));
        const credit = agreement(x.key, b.answers[i], x.kind);
        earned +=
          (mode === "bestie" ? Number(credit === 1) : credit) * x.weight;
      });
      const score = Math.round((100 * earned) / total),
        matched = score >= threshold,
        receipt = randomUUID();
      const saved = await db("answer", {
        submission: id(b.submission),
        id: quizId,
        receipt,
        nickname: str(b.nickname, 40),
        answers:
          board && b.ranked === true
            ? { choices: b.answers, board }
            : b.answers,
        score,
        matched,
        revision: q.revision,
      });
      check(saved, 409);
      if (saved.notify && matched) await alertCreator(saved.notify, receipt);
      return send({ score, matched, receipt });
    }
    if (op === "contact" || op === "withdraw") {
      const receipt = id(b.receipt);
      if (op === "withdraw") await db("withdraw", { id: receipt });
      else {
        check(b.adult === true && b.consent === true);
        let contact: string;
        if (typeof b.contact === "string") contact = str(b.contact, 400);
        else {
          const network = str(b.contact?.network, 20),
            handle = str(b.contact?.handle, 120),
            message = str(b.contact?.message ?? "", 240, 0);
          check(networks.includes(network));
          if (network !== "Other" && !destination(network, handle))
            return res.status(422).json({
              error:
                network === "Email"
                  ? "Enter a valid email address."
                  : network === "Phone" || network === "WhatsApp"
                    ? "Enter a phone number with country code."
                    : "Enter your " +
                      network +
                      " username without spaces or a profile URL.",
            });
          contact = JSON.stringify({ network, handle, message });
        }
        check(await db("contact", { id: receipt, contact }), 403);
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
    if (op === "dashboard") {
      const dashboard = await db("dashboard", { uid });
      for (const row of dashboard.responses)
        if (row.answers.choices) row.answers = row.answers.choices;
      return send(dashboard);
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
      await db("profile", {
        handle: b.handle ? slug(b.handle) : null,
        alerts: b.alerts === true,
        uid,
        name: str(b.name, 40),
        bio: str(b.bio, 180, 0),
        photo,
      });
    } else if (op === "save") {
      const spec = validate(b);
      if (b.id) check(await db("edit", { uid, id: id(b.id), spec }), 403);
      else
        await db(b.privateSave === true ? "draft" : "create", {
          uid,
          id: randomUUID(),
          spec,
        });
    } else if (op === "removeResponse" || op === "toggle" || op === "delete")
      await db(op, { uid, id: id(b.id) });
    else throw 400;
    send({});
  } catch (e) {
    if ((e as any)?.code === "23505")
      return res
        .status(422)
        .json({ error: "That address is already taken. Try another." });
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

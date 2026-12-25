import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

type Action =
  | "dashboard"
  | "profile"
  | "create"
  | "edit"
  | "toggle"
  | "delete"
  | "removeResponse"
  | "report"
  | "open"
  | "score"
  | "answer"
  | "withdraw"
  | "contact"
  | "classicCreate"
  | "classicRead"
  | "classicJoin";
type Query = (action: Action, payload: Record<string, unknown>) => Promise<any>;
export const demo =
  process.env.NODE_ENV === "development" &&
  process.env.LOCAL_DEMO === "1" &&
  !process.env.SUPABASE_SECRET_KEY;

async function local(): Promise<Query> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(".local-db");
  for (const role of ["anon", "authenticated", "service_role"]) {
    if (
      !(await db.query("select 1 from pg_roles where rolname=$1", [role])).rows
        .length
    )
      await db.exec("create role " + role);
  }
  for (const file of ["001_social", "003_data_api"])
    await db.exec(readFileSync("supabase/migrations/" + file + ".sql", "utf8"));
  return async (action, payload) =>
    (
      await db.query<{ result: unknown }>(
        "select public.quiz_api($1,$2::jsonb) as result",
        [action, JSON.stringify(payload)],
      )
    ).rows[0].result;
}
const cache = globalThis as typeof globalThis & { quizLocal?: Promise<Query> };
export function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value)
    throw Object.assign(Error("Missing configuration"), {
      code: "MISSING_" + name,
    });
  return value;
}
export const query: Query = async (action, payload) => {
  if (demo) return (await (cache.quizLocal ??= local()))(action, payload);
  // This client must never receive the guest or creator session.
  const admin = createClient(
    required("NEXT_PUBLIC_SUPABASE_URL"),
    required("SUPABASE_SECRET_KEY"),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
  const { data, error, status } = await admin.rpc("quiz_api", {
    action,
    payload,
  });
  if (error)
    throw Object.assign(Error("Data API failed"), {
      code: error.code || "RPC_FAILED",
      status,
      action,
    });
  return data;
};

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

type Action =
  | "leaders"
  | "directory"
  | "preview"
  | "dashboard"
  | "profile"
  | "create"
  | "draft"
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

function rpc(action: Action) {
  return ["directory", "preview", "profile", "answer"].includes(action)
    ? "sharing_api"
    : "quiz_api";
}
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
  for (const file of ["001_social", "003_data_api", "004_sharing"])
    await db.exec(readFileSync("supabase/migrations/" + file + ".sql", "utf8"));
  return async (action, payload) =>
    action === "draft"
      ? db.query(
          "insert into public.quizzes(id,owner_id,spec,active) values($1,$2,$3::jsonb,false)",
          [payload.id, payload.uid, JSON.stringify(payload.spec)],
        )
      : action === "leaders"
        ? (
            await db.query(
              "select nickname,score from public.responses where quiz=$1 and answers->>'board'=$2 order by score desc, created asc limit 10",
              [payload.id, payload.board],
            )
          ).rows
        : (
            await db.query<{ result: unknown }>(
              `select public.${rpc(action)}($1,$2::jsonb) as result`,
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
  const admin = serviceClient();
  if (action === "draft") {
    const { error } = await admin.from("quizzes").insert({
      id: payload.id,
      owner_id: payload.uid,
      spec: payload.spec,
      active: false,
    });
    if (error) throw error;
    return;
  }
  if (action === "leaders") {
    const { data, error } = await admin
      .from("responses")
      .select("nickname,score")
      .eq("quiz", String(payload.id))
      .eq("answers->>board", String(payload.board))
      .order("score", { ascending: false })
      .order("created")
      .limit(10);
    if (error) throw error;
    return data;
  }
  let response = await admin.rpc(rpc(action), { action, payload });
  // Continue serving existing invitations during the migration 004 rollout.
  if (
    response.error?.code === "PGRST202" &&
    (action === "answer" ||
      (action === "profile" && !payload.handle && !payload.alerts))
  ) {
    response = await admin.rpc("quiz_api", { action, payload });
  }
  const { data, error, status } = response;
  if (error)
    throw Object.assign(Error("Data API failed"), {
      code: error.code || "RPC_FAILED",
      status,
      action,
    });
  return data;
};
export function serviceClient() {
  return createClient(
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
}

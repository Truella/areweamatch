import postgres from "postgres";
import { readFileSync } from "node:fs";
type Query = (sql: string, args?: any[]) => Promise<any[]>;
async function connect(): Promise<Query> {
  if (process.env.DATABASE_URL) {
    const sql = postgres(process.env.DATABASE_URL, {
      prepare: false,
      max: 3,
      ssl: "verify-full",
    });
    return async (s, a = []) => Array.from(await sql.unsafe(s, a));
  }
  if (process.env.NODE_ENV !== "development" || process.env.LOCAL_DEMO !== "1")
    throw Error("Database missing");
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(".local-db");
  await db.exec(readFileSync("supabase/migrations/001_social.sql", "utf8"));
  return async (s, a) => (await db.query(s, a)).rows;
}
const cache = globalThis as typeof globalThis & { connection?: Promise<Query> };
export const query: Query = async (s, a) =>
  (await (cache.connection ??= connect()))(s, a);

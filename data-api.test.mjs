import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

test("only service_role can call quiz_api through the Data API", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon; create role authenticated; create role service_role bypassrls;",
    );
    for (const file of [
      "001_social",
      "003_data_api",
      "004_sharing",
      "004_sharing",
    ])
      await db.exec(
        readFileSync("supabase/migrations/" + file + ".sql", "utf8"),
      );
    for (const fn of ["quiz_api", "sharing_api"])
      for (const role of ["anon", "authenticated", "service_role"]) {
        const { rows } = await db.query(
          `select has_function_privilege($1,'public.${fn}(text,jsonb)','execute') as allowed`,
          [role],
        );
        assert.equal(rows[0].allowed, role === "service_role");
      }
    await db.exec("set role service_role");
    const rpc = async (action, payload) =>
      (
        await db.query("select public.quiz_api($1,$2) as value", [
          action,
          JSON.stringify(payload),
        ])
      ).rows[0].value;
    const uid = crypto.randomUUID(),
      id = crypto.randomUUID();
    await rpc("profile", { uid, name: "Test", photo: "", bio: "" });
    await rpc("create", { uid, id, spec: {} });
    assert.equal(await rpc("edit", { uid: "other", id, spec: {} }), false);
    assert.equal(await rpc("edit", { uid, id, spec: {} }), true);
    assert.equal(await rpc("answer", { id, revision: 1 }), false);
    assert.equal((await rpc("dashboard", { uid })).quizzes[0].revision, 2);
    const share = async (action, payload) =>
      (
        await db.query("select public.sharing_api($1,$2) as value", [
          action,
          JSON.stringify(payload),
        ])
      ).rows[0].value;
    await share("profile", {
      uid,
      name: "Test",
      photo: "",
      bio: "",
      alerts: true,
      handle: "test-user",
    });
    assert.deepEqual(
      (await share("directory", { handle: "test-user" })).links,
      [],
    );
    const submit = () =>
      share("answer", {
        id,
        receipt: crypto.randomUUID(),
        nickname: "Guest",
        answers: [0],
        score: 100,
        matched: true,
        revision: 2,
        submission: crypto.randomUUID(),
      });
    assert.deepEqual(await submit(), { notify: uid });
    assert.deepEqual(await submit(), {});
  } finally {
    await db.close();
  }
});
test("hosted adapter sends an authenticated RPC and sanitizes errors", async (t) => {
  process.env.LOCAL_DEMO = "0";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  const { query } = await import("./lib/db.ts");
  let fail = false;
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const request = new Request(input, init);
    assert.equal(request.url, "https://example.invalid/rest/v1/rpc/quiz_api");
    assert.equal(request.headers.get("apikey"), "sb_secret_test");
    assert.deepEqual(await request.json(), {
      action: "dashboard",
      payload: { uid: "test" },
    });
    return fail
      ? Response.json(
          { code: "42501", message: "private details" },
          { status: 403 },
        )
      : Response.json({ quizzes: [] });
  });
  assert.deepEqual(await query("dashboard", { uid: "test" }), { quizzes: [] });
  fail = true;
  await assert.rejects(query("dashboard", { uid: "test" }), {
    code: "42501",
    message: "Data API failed",
  });
});
test("hosted leaderboard only requests public scores for the current quiz and board", async (t) => {
  process.env.LOCAL_DEMO = "0";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  const { query } = await import("./lib/db.ts");
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const request = new Request(input, init);
    const { pathname, searchParams: params } = new URL(request.url);
    assert.equal(pathname, "/rest/v1/responses");
    assert.equal(params.get("select"), "nickname,score");
    assert.equal(params.get("answers->>board"), "eq.current");
    assert.equal(params.get("quiz"), "eq.test");
    assert.equal(params.get("limit"), "10");
    return Response.json([]);
  });
  assert.deepEqual(
    await query("leaders", { id: "test", board: "current" }),
    [],
  );
});
test("private saves create an inactive quiz in a single insert", async (t) => {
  process.env.LOCAL_DEMO = "0";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  const { query } = await import("./lib/db.ts");
  const spec = { title: "Surprise", listed: true };
  let inserted;
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const request = new Request(input, init);
    assert.equal(request.method, "POST");
    assert.equal(new URL(request.url).pathname, "/rest/v1/quizzes");
    inserted = await request.json();
    return new Response(null, { status: 201 });
  });
  await query("draft", { uid: "creator", id: "test", spec });
  assert.deepEqual(inserted, {
    id: "test",
    owner_id: "creator",
    spec,
    active: false,
  });
});

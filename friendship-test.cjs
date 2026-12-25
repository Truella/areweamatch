const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const root = "http://127.0.0.1:3010";
async function api(op, payload = {}, token = "", status = 200) {
  const r = await fetch(root + "/api/social", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({ ...payload, op }),
  });
  assert.equal(r.status, status, op);
  return r.json();
}
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  try {
    const uid = crypto.randomUUID();
    await api("profile", { adult: true, name: "Sam", photo: "", bio: "" }, uid);
    const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
    p.setDefaultTimeout(10000);
    await p.addInitScript((id) => (localStorage.creator = id), uid);
    await p.goto(root);
    await p.getByText("+ New quiz").click();
    await p.getByRole("button", { name: /Friendship Compare/ }).click();
    assert.equal(
      await p.getByLabel("Quiz title").inputValue(),
      "Could we be besties?",
    );
    await p.getByRole("button", { name: /Bestie challenge Choose/ }).click();
    await p.getByLabel(/Show a top 10/).check();
    await p.getByText("Publish quiz").click();
    const link = await p.getByLabel("Share link").inputValue();
    const id = new URL(link).searchParams.get("q");
    const q = await api("open", { id });
    assert.equal(q.mode, "bestie");
    assert.equal(q.items[0].key, undefined);
    const guest = await browser.newPage({
      viewport: { width: 375, height: 812 },
    });
    guest.setDefaultTimeout(10000);
    await guest.goto(link);
    await guest.getByLabel("Nickname", { exact: true }).fill("Robin");
    const checkbox = guest.locator("input[type=checkbox]");
    assert.equal(await checkbox.nth(2).isChecked(), false);
    for (const input of await checkbox.all()) await input.check();
    await guest.getByText("Start quiz").click();
    for (let i = 0; i < 10; i++) {
      await guest
        .getByText("Question " + (i + 1) + " of 10", { exact: true })
        .waitFor();
      await guest.locator(".option").first().click();
    }
    await guest.getByText("You know me by heart!").waitFor();
    await guest.locator(".leaders li").filter({ hasText: "Robin" }).waitFor();
    await p.getByText("View leaderboard").click();
    await p.locator(".leaders li").filter({ hasText: "Robin" }).waitFor();
    const base = { id, revision: q.revision };
    await api("answer", {
      ...base,
      submission: crypto.randomUUID(),
      answers: Array(10).fill(0),
      adult: true,
      consent: true,
      nickname: "Private",
    });
    assert.deepEqual(await api("leaders", base), {
      leaders: [{ nickname: "Robin", score: 100 }],
    });
    const d = await api("dashboard", {}, uid);
    const robin = d.responses.find((r) => r.nickname === "Robin");
    assert.equal(robin.answers.length, 10);
    await api("withdraw", { receipt: robin.id });
    assert.deepEqual(await api("leaders", base), { leaders: [] });
    for (const mode of ["friendship", "bestie"]) {
      const spec = {
        ...d.quizzes[0].spec,
        mode,
        id,
        leaderboard: false,
        items: [{ kind: "scale", prompt: "Guess", key: 2, weight: 1 }],
      };
      await api("save", spec, uid);
      const { revision } = await api("open", { id });
      await api("leaders", { id, revision }, "", 404);
      const result = await api("answer", {
        id,
        revision,
        submission: crypto.randomUUID(),
        answers: [1],
        nickname: "Test",
        adult: true,
        consent: true,
      });
      assert.equal(result.score, mode === "bestie" ? 0 : 75);
    }
    await api("delete", { id }, uid);
    console.log(
      "Friendship and Bestie templates, scoring, consent, leaderboard privacy and withdrawal passed",
    );
  } finally {
    await browser.close();
  }
})();

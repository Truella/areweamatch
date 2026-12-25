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
    const menu = p.getByRole("combobox", { name: "Start from template" });
    for (const [mode, count] of [
      ["Dating", 10],
      ["Friendship", 7],
      ["Bestie challenge", 7],
    ]) {
      await p.locator(".modePicker button").filter({ hasText: mode }).click();
      await menu.click();
      const options = p.getByRole("option");
      await options.first().waitFor();
      assert.equal(await options.count(), count);
      const prompts = new Set();
      for (let i = 0; i < count; i++) {
        if (i) await menu.click();
        const title = await options.nth(i).innerText();
        await options.nth(i).click();
        const rows = p.locator(".templatePreview li");
        await rows.first().waitFor();
        assert.equal(await rows.count(), Number(title.split("·").pop().trim()));
        for (const text of await rows.allInnerTexts()) prompts.add(text);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          title,
        );
      }
      assert.equal(prompts.size, 40);
      await p.getByText("Close preview").click();
    }
    const preview = async (name) => {
      await menu.click();
      await p.getByRole("option", { name }).click();
    };
    await preview(/Guess my food order/);
    await p.getByText("Use template").click();
    assert.equal(
      await p.getByLabel("Quiz title").inputValue(),
      "Guess my food order",
    );
    await preview(/Inside my phone/);
    await p.getByText("Add 5 new questions").click();
    await preview(/Inside my phone/);
    await p.getByText("All questions are already in your quiz.").waitFor();
    p.once("dialog", (d) => d.dismiss());
    await p.getByText("Use template").click();
    assert.equal(await p.locator("article[id^=item]").count(), 10);
    await p.getByText("Close preview").click();
    await p.getByText("Publish quiz").click();
    const link = await p.getByLabel("Share link").inputValue();
    const q = await api("open", { id: new URL(link).searchParams.get("q") });
    assert.equal(q.items.length, 10);
    assert.equal(q.items[2].kind, "scale");
    assert.equal(q.items[3].kind, "multi");
    console.log("All templates previewed, merged and published a mixed quiz");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

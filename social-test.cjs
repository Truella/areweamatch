const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const root = "http://127.0.0.1:3010";
async function api(op, body = {}, status = 200, token = "") {
  const r = await fetch(root + "/api/social", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({ ...body, op }),
  });
  assert.equal(r.status, status, op);
  return r.json();
}
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  try {
    const c = await browser.newPage();
    c.setDefaultTimeout(9000);
    await c.addInitScript(() =>
      Object.defineProperty(navigator, "share", {
        value: async (data) => {
          window.shared = data;
        },
      }),
    );
    await c.goto(root);
    await c.getByText(/Creator sign in/).click();
    await c.locator("[name=name]").fill("Sam");
    await c.locator("[type=checkbox]").check();
    await c.getByText("Save profile").click();
    await c.getByText("+ New quiz").click();
    await c.getByText("Publish quiz").click();
    const link = await c.getByLabel("Share link").inputValue();
    await c.getByRole("button", { name: "Share", exact: true }).click();
    assert.equal((await c.evaluate(() => window.shared)).url, link);
    const id = new URL(link).searchParams.get("q");
    const quiz = await api("open", { id });
    assert.equal(quiz.items[0].key, undefined);
    for (const match of [true, false]) {
      const p = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      p.setDefaultTimeout(8000);
      await p.goto(link);
      await p
        .getByLabel("Nickname", { exact: true })
        .fill(match ? "Sky" : "Lee");
      for (const box of await p.locator("[type=checkbox]").all())
        await box.check();
      await p.getByText("Start quiz").click();
      for (let i = 0; i < 10; i++) {
        await p
          .getByText("Question " + (i + 1) + " of 10", { exact: true })
          .waitFor();
        await p
          .locator(".option")
          .nth(i < (match ? 3 : 4) ? 1 : 0)
          .click();
      }
      await p.getByText(match ? "70%" : "60%", { exact: true }).waitFor();
      if (match) {
        await p.getByRole("combobox", { name: "Contact method" }).click();
        await p.getByRole("option", { name: "Telegram" }).click();
        await p.locator("[name=handle]").fill("@test");
        await p.locator("[name=message]").fill("Happy birthday 🎂");
        await p.locator("[type=checkbox]").check();
        await p.getByText("Share contact", { exact: true }).click();
        await p.getByText(/Contact shared/).waitFor();
      } else {
        const receipt = await p.evaluate(
          (id) => JSON.parse(localStorage.getItem("receipt:" + id)).receipt,
          id,
        );
        await api(
          "contact",
          { receipt, adult: true, consent: true, contact: "test" },
          403,
        );
      }
      await p.close();
    }
    await c.setViewportSize({ width: 375, height: 812 });
    await c.getByText("Refresh", { exact: true }).click();
    await c.locator(".quizCard").getByText("2 responses ↓").click();
    await c.locator("summary").filter({ hasText: "Sky" }).click();
    assert.equal(
      await c.getByRole("link", { name: "@test" }).getAttribute("href"),
      "https://t.me/test",
    );
    await c.getByText("Happy birthday 🎂", { exact: true }).waitFor();
    assert.equal(await c.evaluate(() => document.body.scrollWidth), 375);
    await c.getByRole("combobox", { name: "Status" }).click();
    await c.getByRole("option", { name: "With contact" }).click();
    assert.equal(await c.locator("details").count(), 1);
    const token = await c.evaluate(() => localStorage.creator);
    const d = await api("dashboard", {}, 200, token);
    assert.equal(d.responses.length, 2);
    assert.equal(d.responses.filter((r) => r.matched).length, 1);
    assert.match(
      d.responses.find((r) => r.matched).contact,
      /"network":"Telegram"/,
    );
    const other = crypto.randomUUID();
    assert.equal((await api("dashboard", {}, 200, other)).responses.length, 0);
    await api("delete", { id }, 200, other);
    await api("withdraw", { receipt: d.responses[0].id });
    assert.equal((await api("dashboard", {}, 200, token)).responses.length, 1);
    await api("toggle", { id }, 200, token);
    await api("open", { id }, 404);
    const paused = await browser.newPage();
    paused.setDefaultTimeout(5000);
    await paused.goto(link);
    await paused.getByText(/This quiz is paused/).waitFor();
    await api("toggle", { id }, 200, token);
    await paused.getByText("Try again").click();
    await paused.getByLabel("Nickname", { exact: true }).waitFor();
    await paused.close();
    await api("delete", { id }, 200, token);
    console.log(
      "Passed creator, mobile guests, threshold, contact restrictions, isolation, withdrawal and pause",
    );
  } finally {
    await browser.close();
  }
})();

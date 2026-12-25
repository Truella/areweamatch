const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const root = "http://127.0.0.1:3010";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(9000);
    const handle = "test-" + crypto.randomUUID().slice(0, 8);
    const click = (text) => p.getByText(text, { exact: true }).click();
    await p.goto(root);
    await p.getByText(/Create my quiz/).click();
    await p.locator("[name=name]").fill("Test creator");
    await p.locator("[name=handle]").fill(handle);
    await p.locator("[type=checkbox]").last().check();
    await click("Save profile");
    await click("+ New quiz");
    await click("Sharing and colors");
    await p.getByPlaceholder("e.g. sam-weekend").fill(handle);
    await p.getByLabel("List on my public profile").check();
    for (let i = 0; i < 8; i++)
      await p.getByText("Remove", { exact: true }).last().click();
    await p.getByLabel("Format for question 1").selectOption("multi");
    await p.locator("#item0 input[type=checkbox]").nth(1).check();
    await p.getByLabel("Format for question 2").selectOption("scale");
    await click("Publish quiz");
    await click("QR code");
    await p.getByText(/Download QR/).waitFor();
    const link = await p.getByLabel("Share link").inputValue();
    assert.equal(link, root + "/q/" + handle);
    const guest = await browser.newPage({
      viewport: { width: 360, height: 800 },
    });
    guest.setDefaultTimeout(9000);
    await guest.goto(root + "/u/" + handle);
    await guest.locator("article a").click();
    await guest.getByLabel("Nickname", { exact: true }).fill("Sam");
    assert.equal(guest.url(), link);
    assert.equal(
      await guest.locator('meta[property="og:title"]').getAttribute("content"),
      "Are we a match?",
    );
    for (const box of await guest.locator("input[type=checkbox]").all())
      await box.check();
    await guest.getByText("Start quiz").click();
    await guest.locator("input[type=checkbox]").first().check();
    await guest.getByText("Next →").click();
    const req = guest.waitForRequest(
      (r) =>
        r.url().includes("/api/social") && r.postDataJSON().op === "answer",
    );
    await guest.locator(".scale button").nth(3).click();
    const payload = (await req).postDataJSON();
    await guest.getByText("63%", { exact: true }).waitFor();
    const dl = guest.waitForEvent("download");
    await guest.getByText(/Download result/).click();
    assert.equal((await dl).suggestedFilename(), "my-match.png");
    assert.equal(await guest.evaluate(() => document.body.scrollWidth), 360);
    const submit = async (data) =>
      (await guest.request.post(root + "/api/social", { data })).status();
    assert.equal(await submit(payload), 409);
    assert.equal(await submit({ ...payload, answers: [[0, 0], 4] }), 400);
    await click("Refresh");
    await p.locator("summary").first().click();
    await p.getByText(/Movie night at home, Dinner with friends/).waitFor();
    p.once("dialog", (d) => d.accept());
    await click("Delete");
    await p.getByText(/Start with ten/).waitFor();
    console.log(
      "Mixed scoring, public listing, QR, preview, PNG, dashboard and repeat protection passed",
    );
  } finally {
    await browser.close();
  }
})();

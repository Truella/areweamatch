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
    await p.getByText(/Creator sign in/).click();
    await p.locator("[name=name]").fill("Test creator");
    await p.locator("[name=handle]").fill(handle);
    await p.locator("[type=checkbox]").last().check();
    await click("Save profile");
    const quizFilter = p.getByRole("combobox", { name: "Quiz", exact: true });
    await p.getByText("+ New quiz").waitFor();
    assert.equal(await quizFilter.count(), 0);
    await click("+ New quiz");
    const bank = p.getByRole("combobox", { name: "Question bank" });
    await bank.click();
    await p.getByRole("listbox").waitFor();
    await p.locator('[role="option"]:focus').waitFor();
    await p.keyboard.press("End");
    await p
      .locator('[role="option"]:focus')
      .filter({ hasText: /good year together/ })
      .waitFor();
    await p.keyboard.press("Enter");
    await p.locator("#item10").waitFor();
    assert.match(
      await p.locator("#item10 input").first().inputValue(),
      /good year together/,
    );
    await p.locator("#item10").getByText("Remove").click();
    await click("Sharing and colors");
    const color = p.getByRole("combobox", { name: "Color" });
    await color.click();
    await p.getByRole("option", { name: "Lavender" }).click();
    assert.equal(
      await p.locator("main").getAttribute("data-theme"),
      "Lavender",
    );
    await color.press("Enter");
    await p.keyboard.press("Escape");
    await p.getByRole("listbox").waitFor({ state: "hidden" });
    const slug = p.getByPlaceholder("e.g. sam-weekend");
    await slug.fill(handle.toUpperCase());
    assert.equal(await slug.inputValue(), handle);
    await p.getByLabel("List on my public profile").check();
    for (let i = 0; i < 8; i++)
      await p.getByText("Remove", { exact: true }).last().click();
    await p
      .getByRole("combobox", { name: "Format for question 1", exact: true })
      .click();
    await p.getByRole("option", { name: "Checkboxes" }).click();
    await p.locator("#item0 input[type=checkbox]").nth(1).check();
    await p
      .getByRole("combobox", { name: "Format for question 2", exact: true })
      .click();
    await p.getByRole("option", { name: "Scale · 1 to 5" }).click();
    const first = p.locator("#item0");
    const toggle = first.locator(".questionToggle");
    const prompt = first.getByLabel("Question 1", { exact: true });
    const original = await prompt.inputValue();
    await prompt.fill("");
    await toggle.click();
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert.equal(await p.locator("#item1 .scale").isVisible(), true);
    await click("Publish quiz");
    await prompt.waitFor();
    await prompt.fill(original);
    await toggle.click();
    assert.ok((await toggle.innerText()).includes(original));
    await toggle.press("Enter");
    assert.ok(await first.locator("input[type=checkbox]").nth(1).isChecked());
    await toggle.click();
    await click("Publish quiz");
    await click("QR code");
    await p.getByText(/Download QR/).waitFor();
    assert.equal(await quizFilter.count(), 0);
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
    await click("+ New quiz");
    await click("Publish quiz");
    await p.locator(".quizCard").nth(1).waitFor();
    assert.equal(await quizFilter.count(), 0);
    await p.locator(".quizCard").first().getByText("0 responses ↓").click();
    await click("Show all responses");
    p.once("dialog", (d) => d.accept());
    await p.getByText("Delete", { exact: true }).first().click();
    await p.locator(".quizCard").nth(1).waitFor({ state: "detached" });
    p.once("dialog", (d) => d.accept());
    await click("Delete");
    await p.getByText(/Choose a template/).waitFor();
    console.log(
      "Mixed scoring, public listing, QR, preview, PNG, dashboard and repeat protection passed",
    );
  } finally {
    await browser.close();
  }
})();

const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const root = "http://127.0.0.1:3010";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  try {
    const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
    p.setDefaultTimeout(12000);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const title = p.getByLabel("Quiz title");
    await p.goto(root);
    await click("Friendship");
    await p.getByText("How often should we check in?").waitFor();
    await click("Bestie challenge");
    await p.getByRole("combobox", { name: "Quiz template" }).click();
    await p.getByRole("option", { name: "Inside my phone" }).click();
    await click("Social media");
    assert.equal(await p.evaluate(() => document.body.scrollWidth), 375);
    await click("Start with this template →");
    await title.waitFor();
    assert.equal(await title.inputValue(), "Inside my phone");
    assert.equal(await p.evaluate(() => localStorage.creator), undefined);
    assert.ok(await p.locator("#item0 input[type=radio]").nth(1).isChecked());
    await title.fill("Phone challenge");
    await click("Continue to save");
    await p.locator("[name=name]").fill("Sky");
    await p.reload();
    await p.locator("[name=name]").fill("Sky");
    await p.locator("[name=adult]").check();
    await click("Save profile");
    await title.waitFor();
    assert.equal(await title.inputValue(), "Phone challenge");
    assert.ok(await p.locator("#item0 input[type=radio]").nth(1).isChecked());
    assert.equal(
      await p.evaluate(() => localStorage.getItem("quiz-sign-in-draft")),
      null,
    );
    await click("Save privately");
    await p.getByText("Paused", { exact: true }).waitFor();
    await p.reload();
    await p.getByText("Phone challenge", { exact: true }).waitFor();
    assert.equal(await p.getByLabel("Share link").count(), 0);
    await click("Publish");
    await p.getByLabel("Share link").waitFor();
    console.log(
      "Guest template selection, profile redirect, draft recovery, private save and publish passed",
    );
  } finally {
    await browser.close();
  }
})();

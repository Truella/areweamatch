const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const root = "http://127.0.0.1:3010";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  try {
    const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
    p.setDefaultTimeout(9000);
    const age = p.locator("input[name=adult]");
    const button = (text) => p.getByText(text, { exact: true }).click();
    await p.goto(root);
    await p.getByText(/Creator sign in/).click();
    await age.waitFor();
    assert.equal(await age.isChecked(), false);
    await age.check();
    await p.reload();
    await p.locator("[name=name]").fill("Sky");
    assert(await age.isChecked());
    await button("Save profile");
    await button("My profile");
    await button("Edit profile");
    await age.waitFor();
    assert.equal(new URL(p.url()).pathname, "/profile/edit");
    assert(await age.isChecked());
    assert.equal(await p.evaluate(() => document.body.scrollWidth), 375);
    await age.uncheck();
    await button("Save profile");
    assert.equal(await age.evaluate((el) => el.validity.valueMissing), true);
    await age.check();
    const handle = "sky-" + crypto.randomUUID().slice(0, 8);
    await p.locator("[name=handle]").fill(handle);
    await p.locator("textarea").fill("Weekend hikes");
    await button("Save profile");
    await p.getByText("Weekend hikes").waitFor();
    assert.equal(new URL(p.url()).pathname, "/profile");
    assert.equal(await p.evaluate(() => document.body.scrollWidth), 375);
    await button("Edit profile");
    await p.reload();
    await age.waitFor();
    assert(await age.isChecked());
    await p.locator("textarea").fill("Discard this");
    await button("Cancel");
    await p.getByText("Weekend hikes").waitFor();
    assert.equal(await p.getByText("What guests see").count(), 0);
    const preview = p.getByRole("link", { name: "View public profile" });
    assert.equal(await preview.getAttribute("href"), "/u/" + handle);
    await preview.click();
    await p.getByText("No public quizzes yet").waitFor();
    await p.getByText("@" + handle, { exact: true }).waitFor();
    await p.getByText("Weekend hikes").waitFor();
    assert.equal(await p.evaluate(() => document.body.scrollWidth), 375);
    await p.goBack();
    await button("Dashboard");
    await button("+ New quiz");
    await button("Publish quiz");
    const link = await p.getByLabel("Share link").inputValue();
    const guest = await browser.newPage();
    guest.setDefaultTimeout(8000);
    await guest.goto(root + "/u/" + handle);
    await guest.getByText("No public quizzes yet").waitFor();
    assert.equal(await guest.locator(".quizShelf a").count(), 0);
    await guest.goto(link);
    const check = guest.locator("[name=adult]");
    await check.waitFor();
    assert.equal(await check.isChecked(), false);
    await check.check();
    await guest.reload();
    await guest.getByLabel("Nickname", { exact: true }).fill("Guest");
    assert(await check.isChecked());
    const consent = guest.getByLabel(/Share my nickname/);
    assert.equal(await consent.isChecked(), false);
    await consent.check();
    await guest.getByText("Start quiz").click();
    await guest.getByText("← Back").click();
    assert(await check.isChecked());
    assert(await consent.isChecked());
    p.once("dialog", (d) => d.accept());
    await button("Delete");
    await p.getByText(/Choose a template/).waitFor();
    console.log(
      "Passed age persistence, required validation, profile navigation, save, cancel and guest back",
    );
  } finally {
    await browser.close();
  }
})();

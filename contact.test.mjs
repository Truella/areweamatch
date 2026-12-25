import { test } from "node:test";
import assert from "node:assert/strict";
import { readContact, destination } from "./lib/contact.ts";
test("legacy Snapchat response separates a message from the username", () => {
  const c = readContact("Snapchat · truellaaa Happy birthday 🎂");
  assert.deepEqual(c, {
    network: "Snapchat",
    handle: "truellaaa",
    message: "Happy birthday 🎂",
  });
  assert.equal(
    destination(c.network, c.handle),
    "https://www.snapchat.com/add/truellaaa",
  );
  assert.equal(readContact("Phone · +1 (555) 555-0000 Hello").message, "Hello");
  assert.equal(readContact("Other · Ask for Jo").handle, "Ask for Jo");
});
test("contact destinations use platform URLs and exclude message content", () => {
  for (const [network, url] of Object.entries({
    Instagram: "https://www.instagram.com/",
    TikTok: "https://www.tiktok.com/@",
    X: "https://x.com/",
    Telegram: "https://t.me/",
  })) {
    assert.equal(destination(network, "@someone"), url + "someone");
    assert.equal(destination(network, "someone?redirect=evil"), null);
  }
  assert.equal(destination("Email", "me@example.org"), "mailto:me@example.org");
  assert.equal(destination("Phone", "+1 (555) 555-0000"), "tel:+15555550000");
  assert.equal(
    destination("WhatsApp", "+1 555 555 0000"),
    "https://wa.me/15555550000",
  );
  assert.equal(destination("Other", "javascript:alert(1)"), null);
});

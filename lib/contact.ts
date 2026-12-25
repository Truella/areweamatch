const profiles = {
  Instagram: "https://www.instagram.com/",
  Snapchat: "https://www.snapchat.com/add/",
  TikTok: "https://www.tiktok.com/@",
  Telegram: "https://t.me/",
  X: "https://x.com/",
};
export const networks = [
  ...Object.keys(profiles),
  "WhatsApp",
  "Email",
  "Phone",
  "Other",
];
export type Contact = { network: string; handle: string; message: string };
export function destination(network: string, handle: string) {
  if (network === "Phone" || network === "WhatsApp") {
    const number = handle.replace(/[ ().-]/g, "");
    if (!/^\+?\d{7,15}$/.test(number)) return null;
    return network === "Phone"
      ? "tel:" + number
      : "https://wa.me/" + number.replace(/^\+/, "");
  }
  if (network === "Email")
    return /^[^\s@?#%]+@[^\s@?#%]+\.[^\s@?#%]+$/.test(handle)
      ? "mailto:" + encodeURIComponent(handle).replace("%40", "@")
      : null;
  if (network === "Other") {
    try {
      const url = new URL(handle);
      return url.protocol === "https:" && !url.username && !url.password
        ? url.href
        : null;
    } catch {
      return null;
    }
  }
  const username = handle.replace(/^@/, "");
  if (
    !Object.hasOwn(profiles, network) ||
    !/^[a-zA-Z0-9_.-]+$/.test(username) ||
    !/[a-zA-Z0-9_]/.test(username)
  )
    return null;
  return profiles[network as keyof typeof profiles] + username;
}
export function readContact(raw: string): Contact {
  // Older clients sent "Network · handle message" without a field boundary.
  if (raw.startsWith("{")) {
    try {
      const obj = JSON.parse(raw);
      if (
        networks.includes(obj.network) &&
        typeof obj.handle === "string" &&
        typeof obj.message === "string"
      )
        return obj;
    } catch {}
  }
  const [network, ...parts] = raw.split(" · ");
  const text = parts.join(" · ").trim();
  if (!networks.includes(network) || !text)
    return { network: "Contact", handle: raw, message: "" };
  const match =
    network === "Phone" || network === "WhatsApp"
      ? text.match(/^(\+?[\d(][\d ().-]*\d)(?:\s+([\s\S]*))?$/)
      : text.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  if (!match || !destination(network, match[1]))
    return { network, handle: text, message: "" };
  return { network, handle: match[1], message: match[2] || "" };
}

// Letter content — the short personal note the envelope's letter card
// shows once it expands. Personalized via ?to= when present.
// Returning visitors (same session) and ?goto= links skip it.

// (the names in the order of the home that hosts: config.js)
import { CONFIG_DEFAULTS, coupleNames } from "./config.js";

// Pen ink for the handwritten address — the 3D envelope and api/og-image.js
// (which writes names onto the captured envelope) use the same colour
export const INK_PEN = "rgba(62,48,54,0.9)";

const MAX_NAME = 40; // graphemes — longer ?to= values are cut with "…"

// A ?to= value made safe to show: trimmed, control chars dropped, capped by
// grapheme (never splits a Thai tone mark from its consonant)
export function clipName(raw) {
  const name = String(raw ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim();
  const seg = new Intl.Segmenter("th", { granularity: "grapheme" });
  const g = Array.from(seg.segment(name), (s) => s.segment);
  return g.length > MAX_NAME ? `${g.slice(0, MAX_NAME - 1).join("")}…` : name;
}

// "ถึง คุณต้น" — shared by the letter, the envelope front and link previews.
// ?to= links often already include the honorific ("?to=คุณสมชาย") —
// don't stack a second "คุณ" in front of it
export function salutation(guestName) {
  const name = politeName(guestName);
  return name && `ถึง ${name}`;
}

export function politeName(guestName) {
  const name = clipName(guestName);
  return name && !/^คุณ/.test(name) ? `คุณ${name}` : name;
}

// Link-preview title — api/og.js serves it, the send-invites page (card.html)
// shows it in its LINE preview
export function previewTitle(couple, dateDisplay, guestName, event = CONFIG_DEFAULTS.event_name) {
  const to = salutation(guestName);
  return to
    ? `${to} — ${couple} ขอเรียนเชิญร่วม${event}`
    : `${couple} — ขอเรียนเชิญร่วม${event} ${dateDisplay}`;
}

// The guest's own invite link (bare site link without a name)
export function inviteLink(origin, guestName) {
  const name = clipName(guestName);
  return name ? `${origin}/?to=${encodeURIComponent(name)}` : `${origin}/`;
}

// The same link for the QR code on the picture card. Percent-encoded Thai takes
// nine letters a character, and a code that dense is not read off a phone:
// ?g= is the name in windows-874 (one byte a character) as base64url.
export function qrLink(origin, guestName) {
  const bytes = Array.from(clipName(guestName), (ch) => {
    const c = ch.codePointAt(0);
    if (c < 0x80) return c;
    if (ch === "…") return 0x85; // clipName's own mark
    return c > 0xe00 && c < 0xe5c ? c - 0xe00 + 0xa0 : null;
  });
  if (!bytes.length || bytes.includes(null)) return inviteLink(origin, guestName);
  const g = btoa(String.fromCharCode(...bytes));
  return `${origin}/?g=${g.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

// Who a link is for: ?to=NAME, or ?g= from a QR code
export function guestFrom({ to, g } = {}) {
  if (to || !g) return to || "";
  try {
    const raw = atob(String(g).replace(/-/g, "+").replace(/_/g, "/"));
    return new TextDecoder("windows-874").decode(Uint8Array.from(raw, (ch) => ch.charCodeAt(0)));
  } catch {
    return ""; // a damaged link still opens the invitation
  }
}
export const guestInUrl = () => guestFrom(Object.fromEntries(new URLSearchParams(window.location.search)));

export function letterContent(cfg, guestName) {
  const c = { ...CONFIG_DEFAULTS, ...cfg };
  const dateDisplay = cfg?.event_date_display || "วันสำคัญของเรา";
  return {
    to: salutation(guestName) || "ถึงคนสำคัญของเรา",
    body:
      `ขอบคุณที่อยู่ในช่วงเวลาดีๆ ของเราเสมอมา ` +
      (c.home === "non"
        ? `${dateDisplay} ครอบครัวของ${c.groom_name}จะต้อนรับ${c.bride_name}เข้าบ้าน ` +
          `และบ้านจะอบอุ่นกว่านี้อีกมาก ถ้ามีคุณอยู่ตรงนั้นด้วยกัน`
        : `${dateDisplay} คือวันที่สำคัญที่สุดของเราสองคน ` +
          `และมันจะสมบูรณ์กว่านี้อีกมาก ถ้ามีคุณอยู่ตรงนั้นด้วยกัน`),
    sign: `ด้วยรัก — ${coupleNames(c)}`,
  };
}

// The letter overlay itself now lives inside the envelope sequence —
// the card that rises out of the envelope expands into the readable
// letter (see envelope.js expandLetter). This module keeps only the
// content builder so the wording stays unit-testable.

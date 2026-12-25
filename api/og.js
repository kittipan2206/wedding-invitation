import fs from "fs";
import path from "path";
import {
  CONFIG_DEFAULTS,
  coupleNames,
  normalizeConfigValues,
  validateConfig,
} from "../src/js/config.js";
import { clipName, guestFrom, previewTitle } from "../src/js/letter.js";
import { fetchSheet } from "./config.js";

// Single source of truth with the client (a stale copy here once still
// said 15 มีนาคม 2569 in link previews)
const DEFAULTS = CONFIG_DEFAULTS;
const SITE = new URL(DEFAULTS.og_image).origin;

// Link previews are made by robots, which read the page once and remember it: they
// wait for the sheet itself. A guest gets the last known settings or none at all, and
// then the page asks for them while its loader is up — never a blank screen
const ROBOT = /bot|crawl|spider|preview|externalhit|line-poker|whatsapp/i;
const GUEST_WAIT_MS = 800;

// What the sheet last told a robot — best-effort, for warm instances
let _live = null;
let _liveAt = -Infinity;
const TTL_MS = 5 * 60 * 1000; // 5 minutes

// → the raw sheet data, or null when there is none in time
async function getLive(robot) {
  if (Date.now() - _liveAt < TTL_MS) return _live;
  if (!robot)
    return Promise.race([
      // (not cut off when late: the answer is for the next guest, in the cache)
      fetch(`${SITE}/api/config`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      new Promise((r) => setTimeout(r, GUEST_WAIT_MS, null)),
    ]);
  try {
    [_live, _liveAt] = [await fetchSheet(5000), Date.now()];
  } catch {
    // unreachable — what it said before, or the defaults
  }
  return _live;
}

// JSON for an inline <script>: "<" escaped so sheet text can never close
// the tag (the sheet is admin-edited, but it's still user input)
export function ssrConfigScript(live) {
  if (!live) return "";
  const json = JSON.stringify(live).replace(/</g, "\\u003c");
  return `<script>window.__SSR_CONFIG=${json}</script>`;
}

function escAttr(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Short deterministic hash (FNV-1a, base36) — used to version the og:image URL
// so Facebook/LINE/Twitter re-scrape when shared details change. The image is
// evergreen, but the cache-bust forces crawlers to drop their old cached preview
// (which may still hold the previous static image + stale description).
function shortHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

// Fills the {{og_*}} placeholders. Also run at build time with the defaults
// (vite.config.js) so hosts without this function — Cloudflare Pages serves
// the static index.html — still give crawlers a real title and image.
// `to` = the ?to= guest: their name heads the title and the image is the
// cover addressed to them (api/og-image.js).
export function renderPage(html, cfg, live = null, to = "") {
  // After the wedding day, shared links read as a memory album, not an invite
  // (GAS may return event_date_iso as a full ISO datetime — take the date part)
  const datePart = String(cfg.event_date_iso || "").slice(0, 10);
  const postEvent =
    /^\d{4}-\d{2}-\d{2}$/.test(datePart) &&
    new Date() > new Date(`${datePart}T23:59:59+07:00`);

  const couple = coupleNames(cfg);
  const event = cfg.event_name || DEFAULTS.event_name;
  const guest = postEvent ? "" : clipName(to);
  const title = escAttr(
    postEvent
      ? `${couple} — ขอบคุณที่ร่วมงานแต่งงานของเรา`
      : previewTitle(couple, cfg.event_date_display, guest, event),
  );
  const description = escAttr(
    postEvent
      ? `ภาพความทรงจำจากงานแต่งงาน ${couple} ${cfg.event_date_display}`
      : `ขอเรียนเชิญร่วม${event} ${couple} ` +
          `ใน${cfg.event_date_display}` +
          (cfg.venue_name ? ` ณ ${cfg.venue_name}` : "") +
          (cfg.rsvp_deadline_display
            ? ` กรุณาตอบรับภายในวันที่ ${cfg.rsvp_deadline_display}`
            : ""),
  );
  // Evergreen image, but version the URL so crawlers re-scrape when the couple
  // changes any shared detail (date/venue/names/deadline → new hash → new URL).
  // (the sheet may override the picture, also with a bare "/path"; a value that
  // is no address at all must not take the page down)
  const site = DEFAULTS.og_image;
  const baseImage = URL.canParse(cfg.og_image, site) ? new URL(cfg.og_image, site).href : site;
  const ver = shortHash(
    [
      couple,
      cfg.event_date_display,
      cfg.venue_name,
      cfg.rsvp_deadline_display,
      postEvent ? "post" : "pre",
      "garden-3", // bump when scripts/og-capture.mjs draws a new picture
    ].join("|"),
  );
  const image = guest
    ? `${new URL(site).origin}/api/og-image?to=${encodeURIComponent(guest)}`
    : postEvent
      ? `${new URL(site).origin}/og-album.jpg`
      : baseImage;
  const sep = image.includes("?") ? "&" : "?";
  const ogImage = escAttr(`${image}${sep}v=${ver}`);

  return html
    .replaceAll("{{og_title}}", title)
    .replaceAll("{{og_description}}", description)
    .replaceAll("{{og_image}}", ogImage)
    // the page starts from this config instantly instead of re-asking GAS
    .replace("</head>", `${ssrConfigScript(live)}</head>`);
}

export default async function handler(req, res) {
  // Locate the template HTML:
  // - Production (Vercel): dist/_template.html (renamed by postbuild so it's not served statically)
  // - Local dev (vercel dev): source index.html
  let htmlPath = path.join(process.cwd(), "dist", "_template.html");
  if (!fs.existsSync(htmlPath)) {
    htmlPath = path.join(process.cwd(), "dist", "index.html");
  }
  if (!fs.existsSync(htmlPath)) {
    htmlPath = path.join(process.cwd(), "index.html");
  }

  let html;
  try {
    html = fs.readFileSync(htmlPath, "utf-8");
  } catch {
    res.status(500).end("index.html not found");
    return;
  }

  const live = await getLive(ROBOT.test(req.headers?.["user-agent"]));
  // same cleanup the page applies — the sheet says "วันเสาร์" for a
  // Sunday and link previews used to repeat it
  const cfg = live ? validateConfig({ ...DEFAULTS, ...normalizeConfigValues(live) }) : { ...DEFAULTS };
  html = renderPage(html, cfg, live, guestFrom(req.query));

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  // CDN-level cache: 5 min fresh, then keep serving the cached page instantly
  // while it refreshes in the background. A page without the settings is for this
  // one guest only
  res.setHeader("Cache-Control", live ? "s-maxage=300, stale-while-revalidate=86400" : "no-store");
  res.send(html);
}

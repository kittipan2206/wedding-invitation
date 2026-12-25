import { BLUE, HOME } from "./home.js";

export const SHEET_URL =
  "https://script.google.com/macros/s/AKfycbx3xzXnYpTqjmhY7MjYrgQ03c_9TvtNgYtiP_afh9VbOTDt6E_8As_u32FSX7yKAoQG/exec";

// Fallback when GAS is unreachable on a first visit (no cache). Keep in sync
// with the live sheet — stale values here once flipped guests into memory
// mode before the wedding (main.js now also refuses memory mode on defaults).
export const CONFIG_DEFAULTS = {
  groom_name: "นนท์",
  bride_name: "เมย์",
  // the drawn names; not in the sheet, so a rename there needs one here too
  groom_name_en: "Non",
  bride_name_en: "May",
  event_name: "งานวาลีมะห์",
  event_date_display: "วันอาทิตย์ที่ 14 มีนาคม พ.ศ. 2570",
  event_date_iso: "2027-03-14",
  event_time_ceremony: "09:00",
  event_time_lunch: "13:00",
  venue_name: "ตำบลแป-ระ, อำเภอท่าแพ, จังหวัดสตูล",
  venue_maps_url: "https://maps.app.goo.gl/7PQxdmqd1pa38qa4A",
  dress_code: "สีพาสเทล",
  rsvp_deadline_display: "14 มีนาคม 2570",
  rsvp_deadline_iso: "2027-03-14",
  music_url: "/music/เล่นเปียโน.mp3",
  travel_airport: "ระยะทางประมาณ 1-2 ชั่วโมงจากสนามบิน",
  travel_hotel: "โรงแรมในตัวเมืองสตูล ห่างจากงาน 34 กม. ขับรถประมาณ 35 นาที",
  travel_car: "มีที่จอดรถสำหรับแขก ไม่มีค่าใช้จ่าย",
  og_image: "https://siriwan.kittipan.net/og-cover.jpg",
};

// What is different about the day at the groom's home. The sheet can change any
// of it with the same key behind "non_" (non_event_date_iso, non_venue_name …)
// ตัวอย่าง: the date and the place are made up until the family has set them;
// vercel.json does not serve /non before that.
const GROOM_HOME = {
  event_name: "งานเลี้ยงต้อนรับเจ้าสาว",
  event_date_display: "วันอาทิตย์ที่ 21 มีนาคม พ.ศ. 2570",
  event_date_iso: "2027-03-21",
  rsvp_deadline_display: "14 มีนาคม 2570",
  rsvp_deadline_iso: "2027-03-14",
  venue_name: "บ้านเจ้าบ่าว (รอที่อยู่จริง)",
};

// Normalize values that Google Sheets auto-converted to ISO datetime strings.
// e.g. "11:00" → "1899-12-30T11:00:00.000Z"  (time-only epoch)
//      "2026-03-15" → "2026-03-15T00:00:00.000Z"  (date cell)
export function normalizeConfigValues(data) {
  const isoRe =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
  const out = {};
  Object.entries(data).forEach(([key, raw]) => {
    if (typeof raw !== "string" || !isoRe.test(raw)) {
      out[key] = raw;
      return;
    }
    const d = new Date(raw);
    if (isNaN(d.getTime())) {
      out[key] = raw;
      return;
    }
    // Time-only: Sheets encodes as epoch year 1899/1900
    if (d.getUTCFullYear() <= 1900) {
      const hh = String(d.getUTCHours()).padStart(2, "0");
      const mm = String(d.getUTCMinutes()).padStart(2, "0");
      out[key] = `${hh}:${mm}`;
      return;
    }
    // Date field — return YYYY-MM-DD
    const yyyy = d.getUTCFullYear();
    const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    out[key] = `${yyyy}-${mo}-${dd}`;
  });
  return out;
}

// The two names, whoever hosts the day first (home.js)
const names = (c, script = "") => {
  const pair = [c[`bride_name${script}`], c[`groom_name${script}`]];
  return (c.home || HOME) === "non" ? pair.reverse() : pair;
};
export const coupleNames = (c) => names(c).join(" & ");
// …and on one line of copperplate: envelope, letter, loader
export const scriptNames = (c) => names(c, "_en").join(" & ");

// …and as one drawn piece: two stepped lines of copperplate, the "&" in the
// step, the Thai names small beneath (.name-lockup in garden.css)
export const nameLockup = (c) => {
  const [first, second] = names(c, "_en");
  return (
    `<span class="hero-name hero-name--first">${first}</span> ` +
    `<span class="ampersand">&amp;</span> ` +
    `<span class="hero-name hero-name--second">${second}</span> ` +
    `<span class="names-th">${names(c).join(" &amp; ")}</span>`
  );
};

// "2027-02-28" → "28 . 02 . 2027": reads the same to every guest
export const shortDate = (iso = "") =>
  /^\d{4}-\d\d-\d\d$/.test(iso) ? iso.split("-").reverse().join(" . ") : "";

// "วันอาทิตย์ที่ 28 กุมภาพันธ์ พ.ศ. 2570" → its three lines. A display text in
// any other shape is kept whole under the day number from the ISO date.
export function splitDate(display = "", iso = "") {
  const m = display.match(/^(\D*?)\s*(\d{1,2})\s+(\D.*)$/);
  return m
    ? { week: m[1], num: m[2], month: m[3] }
    : { week: "", num: String(Number(iso.slice(8, 10)) || ""), month: display };
}

// ── Display-string validation ────────────────────────────────────────────────
// Admin edits the sheet by hand — guard guests from common slips: trailing
// punctuation, and a weekday word that doesn't match the actual date.

const THAI_WEEKDAYS = [
  "อาทิตย์",
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัสบดี",
  "ศุกร์",
  "เสาร์",
];

export function cleanDisplayString(value) {
  if (typeof value !== "string") return value;
  return value.trim().replace(/[.,\s]+$/, "");
}

export function fixWeekday(display, iso) {
  if (typeof display !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso || ""))
    return display;
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay();
  const correct = THAI_WEEKDAYS[day];
  const m = display.match(
    /วัน(อาทิตย์|จันทร์|อังคาร|พุธ|พฤหัสบดี|พฤหัสฯ|พฤหัส|ศุกร์|เสาร์)/,
  );
  if (!m) return display;
  const found = m[1].startsWith("พฤหัส") ? "พฤหัสบดี" : m[1];
  if (found === correct) return display;
  console.warn(
    `[wedding-config] "${m[0]}" ใน "${display}" ไม่ตรงกับวันที่จริง ${iso} (วัน${correct}) — แก้ให้อัตโนมัติแล้ว กรุณาแก้ในชีต Admin ด้วย`,
  );
  return display.replace(m[0], `วัน${correct}`);
}

export function validateConfig(c, home = HOME) {
  const out = { ...c, home };
  if (home === "non") {
    Object.assign(out, GROOM_HOME);
    for (const key in c) if (key.startsWith("non_") && c[key]) out[key.slice(4)] = c[key];
  }
  out.event_date_display = fixWeekday(
    cleanDisplayString(out.event_date_display),
    out.event_date_iso,
  );
  out.rsvp_deadline_display = cleanDisplayString(out.rsvp_deadline_display);
  if (out.rsvp_deadline_iso && out.event_date_iso) {
    const deadline = new Date(`${out.rsvp_deadline_iso}T23:59:59+07:00`);
    const eventEnd = new Date(`${out.event_date_iso}T23:59:59+07:00`);
    const now = new Date();
    if (now > deadline && now < eventEnd) {
      console.warn(
        "[wedding-config] RSVP ปิดรับแล้ว (เลย rsvp_deadline_iso) แต่วันงานยังมาไม่ถึง — ตรวจสอบ deadline ในชีต Admin",
      );
    }
  }
  return out;
}

const CACHE_KEY = "weddingConfig";
const CACHE_TTL = 10 * 60 * 1000; // 10 minutes

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { data, ts } = JSON.parse(raw);
    if (Date.now() - ts > CACHE_TTL) return null; // expired
    return data;
  } catch {
    return null;
  }
}

function writeCache(data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ data, ts: Date.now() }));
  } catch {
    // localStorage unavailable (e.g. private browsing quota) — silently ignore
  }
}

// Cold first visit: how long the page may wait on GAS before rendering the
// built-in defaults (GAS regularly takes 2–12 s). The real config still
// swaps in the moment it arrives.
export const CONFIG_WAIT_MS = 2500;

// Concurrent callers share one request (the cold-visit wait and the SWR
// refresh used to fire two in parallel)
let inflight = null;
function fetchFromGAS() {
  inflight ??= fetch(`${SHEET_URL}?type=config`, { redirect: "follow" })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) =>
      data && typeof data === "object" && !Array.isArray(data)
        ? normalizeConfigValues(data)
        : null,
    )
    .catch(() => null)
    .finally(() => (inflight = null));
  return inflight;
}

// Config the server already fetched while rendering this HTML (api/og.js)
function readServerConfig() {
  const d = typeof window !== "undefined" && window.__SSR_CONFIG;
  return d && typeof d === "object" ? normalizeConfigValues(d) : null;
}

export async function fetchConfig() {
  const server = readServerConfig();
  if (server) writeCache(server);
  const known = readCache() || server;

  // Revalidate in background (SWR) — always fetch a fresh copy quietly
  const fresh = fetchFromGAS().then((data) => {
    if (data) writeCache(data);
    return data;
  });

  if (known) {
    // If data changed vs what we rendered, re-inject automatically
    fresh.then((data) => {
      if (data && JSON.stringify(data) !== JSON.stringify(known))
        injectConfig(data);
    });
    return known;
  }

  // Cold visit: wait for GAS, but never longer than CONFIG_WAIT_MS
  const winner = await Promise.race([
    fresh,
    new Promise((r) => setTimeout(() => r(undefined), CONFIG_WAIT_MS)),
  ]);
  if (winner !== undefined) return winner;
  // rendering defaults for now; the late answer swaps in when it lands
  fresh.then((data) => data && injectConfig(data));
  return null;
}

// Thai puts no spaces between words, so a browser cuts its lines by dictionary
// ("ไม่มีค่า|ใช้จ่าย") and Safari even inside "1-2". Cut between phrases instead, and
// keep a number with the word after it.
const phrases = (text) =>
  (String(text).match(/(?:\S*\d )*\S+/g) || []).flatMap((phrase, i) => {
    const span = document.createElement("span");
    span.style.cssText = "display:inline-block;vertical-align:top";
    span.textContent = phrase;
    return i ? [" ", span] : [span];
  });

export function injectConfig(cfg) {
  const c = validateConfig({ ...CONFIG_DEFAULTS, ...(cfg || {}) });
  window.__weddingConfig = c;
  const couple = coupleNames(c);

  // [data-config] simple text injection (travel items, etc.)
  document.querySelectorAll("[data-config]").forEach((el) => {
    const key = el.getAttribute("data-config");
    if (c[key] != null) el.replaceChildren(...phrases(c[key]));
  });

  // Hero couple names
  const heroNames = document.querySelector(".hero-names");
  if (heroNames) heroNames.innerHTML = nameLockup(c);

  // Footer names + date
  const footerNames = document.getElementById("footer-names");
  if (footerNames)
    footerNames.innerHTML = nameLockup(c);

  const footerDate = document.getElementById("footer-date");
  if (footerDate) footerDate.textContent = shortDate(c.event_date_iso) || c.event_date_display;

  const heroDate = document.querySelector(".hero-date");
  if (heroDate) heroDate.textContent = shortDate(c.event_date_iso) || c.event_date_display;

  const heroEvent = document.querySelector(".hero-event");
  if (heroEvent) heroEvent.textContent = `${c.event_name} ณ บ้าน${BLUE ? "เจ้าบ่าว" : "เจ้าสาว"}`;

  // Detail cards
  const dcDate = document.getElementById("dc-date");
  if (dcDate) dcDate.textContent = c.event_date_display;

  // …and the big date past the arches: "วันอาทิตย์ที่" / 28 / "กุมภาพันธ์ …"
  const day = splitDate(c.event_date_display, c.event_date_iso);
  Object.entries(day).forEach(([part, text]) => {
    const el = document.getElementById(`day-${part}`);
    if (el) el.textContent = text;
  });

  const dcTime = document.getElementById("dc-time");
  if (dcTime)
    dcTime.innerHTML = `<span><b>${c.event_time_ceremony}</b> เริ่มงาน</span><span><b>${c.event_time_lunch}</b> รับประทานอาหาร</span>`;

  const dcVenue = document.getElementById("dc-venue");
  if (dcVenue) {
    const m = c.venue_name.match(/^(.+?)\s+(จังหวัด.+)$/);
    dcVenue.innerHTML = m ? `${m[1]}<br/>${m[2]}` : c.venue_name;
  }

  const dcDress = document.getElementById("dc-dress");
  if (dcDress) dcDress.textContent = c.dress_code;

  // Map navigate button href
  // navigate button + the illustrated map card
  if (c.venue_maps_url)
    document
      .querySelectorAll("#map-navigate-btn, #map-card")
      .forEach((a) => (a.href = c.venue_maps_url));

  // Map iframe src
  const mapIframe = document.getElementById("map-iframe");
  if (mapIframe && c.venue_maps_embed) mapIframe.src = c.venue_maps_embed;

  // RSVP deadline
  const rsvpDeadline = document.getElementById("rsvp-deadline-text");
  if (rsvpDeadline)
    rsvpDeadline.textContent = `กรุณาตอบรับภายในวันที่ ${c.rsvp_deadline_display}`;

  // Envelope fronts — couple names (main envelope + RSVP mail-away envelope)
  document.querySelectorAll(".env-couple").forEach((el) => {
    el.textContent = scriptNames(c);
  });

  // RSVP reply-letter + guestbook composer letterheads
  const rsvpLetterTo = document.getElementById("rsvp-letter-to");
  if (rsvpLetterTo)
    rsvpLetterTo.textContent = `ถึง ${couple}`;
  const gbLetterTo = document.getElementById("gb-letter-to");
  if (gbLetterTo)
    gbLetterTo.textContent = `ถึง ${couple}`;

  // Admin auth screen + topbar (if on admin page)
  const authSub = document.getElementById("auth-sub");
  if (authSub) authSub.textContent = couple;
  const adminBrand = document.getElementById("admin-brand");
  if (adminBrand)
    adminBrand.textContent = `Admin — ${couple}`;

  // Guestbook sub + thanks
  const gbSub = document.getElementById("guestbook-sub");
  if (gbSub)
    gbSub.textContent = `ฝากคำอวยพรให้${couple}`;

  const gbThanks = document.getElementById("guestbook-thanks-msg");
  if (gbThanks)
    gbThanks.textContent = `คำอวยพรของท่านส่งถึง${couple}แล้ว ♡`;

  // Calendar button href (build dynamically from config)
  const calBtn = document.getElementById("calendar-btn");
  if (calBtn && c.event_date_iso && c.event_time_ceremony) {
    const dateCompact = c.event_date_iso.replace(/-/g, "");
    const [ch, cm] = c.event_time_ceremony.split(":");
    const startDT = `${dateCompact}T${ch}${cm}00`;
    const endDT = `${dateCompact}T160000`;
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: `${c.event_name} ${couple}`,
      dates: `${startDT}/${endDT}`,
      ctz: "Asia/Bangkok",
      details: `ขอเรียนเชิญร่วม${c.event_name} ${couple}`,
      location: c.venue_name || "",
    });
    const gcalHref = `https://calendar.google.com/calendar/render?${params}`;
    calBtn.href = gcalHref;
    // Same link inside the RSVP thank-you nudge
    const tyGcal = document.getElementById("ty-gcal-btn");
    if (tyGcal) tyGcal.href = gcalHref;
  }

  // Page title + meta tags — after the event, memory mode owns these
  // (SWR background re-inject must not flip them back to invite wording)
  if (document.body.classList.contains("post-event")) return;
  const title = `${couple} — ขอเรียนเชิญร่วม${c.event_name}`;
  document.title = title;
  const metaDesc = `ขอเรียนเชิญร่วม${c.event_name} ${couple} ${c.event_date_display} ณ ${c.venue_name}`;
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute("content", metaDesc);
  document
    .querySelector('meta[property="og:title"]')
    ?.setAttribute("content", title);
  document
    .querySelector('meta[property="og:description"]')
    ?.setAttribute("content", metaDesc);
  document
    .querySelector('meta[name="twitter:title"]')
    ?.setAttribute("content", title);
  document
    .querySelector('meta[name="twitter:description"]')
    ?.setAttribute("content", metaDesc);

  // pages that draw pictures from these facts (card.html) start over
  document.dispatchEvent(new Event("weddingconfig"));
}

// The picture card (card.html): the same invitation in many looks, eight in Thai
// and a set in English with as few words as possible.
// The paper, flowers, Bismillah and drawn names are one picture per theme
// (public/cards, photographed by `npm run cards` from scripts/card), and what
// the couple can change in the admin page is written on top here, so a new time
// or place shows on every theme at once.
import { shortDate } from "./config.js";
import layout from "./card-layout.json";
import { clipName, politeName, qrLink } from "./letter.js";
import { isApple, isIOS } from "./platform.js";
import { qrDataUrl } from "./qr.js";

// ink: the colour of the QR code; foil: the big figures in metal instead of ink;
// dated: the date is part of the picture
export const THEMES = [
  { id: "vellum", name: "กระดาษไข", ink: "#6d2c44" },
  { id: "arch", name: "ซุ้มสวน", ink: "#6d2c44" },
  { id: "letters", name: "อักษรในสวน", ink: "#74304a" },
  { id: "sea", name: "ทะเลสตูล", ink: "#335051" },
  { id: "toile", name: "ลายคราม", ink: "#3d5a85" },
  { id: "light", name: "แดดเช้า", ink: "#5b4538" },
  { id: "fern", name: "นิตยสาร", ink: "#6d2c44" },
  { id: "ruby", name: "ทับทิมทอง", ink: "#5a2138", foil: ["#fbe8d9", "#d9a58c", "#f8dfcf"] },
  { id: "en-window", lang: "en", name: "หน้าต่าง", ink: "#6d2c44" },
  { id: "en-pearl", lang: "en", name: "กุหลาบขาว", ink: "#5b4538" },
  { id: "en-figures", lang: "en", name: "วันของเรา", ink: "#6d2c44", dated: true },
  { id: "en-column", lang: "en", name: "แถบดอกไม้", ink: "#6d2c44" },
  { id: "en-horizon", lang: "en", name: "เกาะยามเช้า", ink: "#335051" },
  { id: "en-evening", lang: "en", name: "สวนยามค่ำ", ink: "#3b1a2e", foil: ["#fbe8d9", "#d9a58c", "#f8dfcf"] },
];

// A card with the date in its picture is left out once the date has changed
export const themesFor = (c) => THEMES.filter((t) => !t.dated || layout.date === c.event_date_iso);

export const CARD_W = 1080; // the layout's units; 5 × 7 in
export const CARD_H = 1512;
const SCALE = 1.5; // 324 dots an inch, enough for a print shop

const say = (iso, language, part) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(language, { [part]: "long", timeZone: "UTC" });

// "09:00" → morning, "nine o’clock"; "13:30" → afternoon, "half past one": the
// hour in words, as formal invitations have it (and this font's figure one
// looks like a capital I)
const HOURS = "twelve one two three four five six seven eight nine ten eleven".split(" ");
function spoken(time) {
  const [h, m] = String(time).split(":").map(Number);
  const hour = HOURS[h % 12];
  const said = { 0: `${hour} o’clock`, 15: `quarter past ${hour}`, 30: `half past ${hour}`, 45: `quarter to ${HOURS[(h + 1) % 12]}` }[m];
  return { part: h < 12 ? "morning" : h < 17 ? "afternoon" : "evening", hour: said ?? String(time) };
}

// Everything on a card that can change, by the name its place has in the layout
export function cardText(c, guestName = "") {
  const iso = c.event_date_iso;
  const [year, mm, dd] = iso.split("-");
  const buddhist = String(Number(year) + 543);
  const clock = String(c.event_time_ceremony).replace(":", ".");
  const week = say(iso, "th-TH", "weekday");
  const { part, hour } = spoken(c.event_time_ceremony);
  const when = `${say(iso, "en-GB", "weekday")} ${part}`;
  return {
    guest: politeName(guestName),
    event: `ร่วม${c.event_name}`,
    day: String(Number(dd)),
    mm,
    yy: buddhist.slice(-2),
    week,
    mon: say(iso, "th-TH", "month"),
    year: buddhist,
    start: `เริ่มงาน ${clock} น.`,
    time: `${week} ${clock} น.`,
    place: c.venue_name.replace(/[\s,]+/g, " ").trim().replace(/(^| )(ตำบล|อำเภอ|จังหวัด)/g, "$1"),
    // English: a Latin name takes no "คุณ"
    guest_en: clipName(guestName),
    date_en: shortDate(iso).replaceAll(" ", ""),
    when_en: when,
    from_en: `from ${hour}`,
    both_en: `${when}, from ${hour}`,
  };
}

// Pictures are kept once loaded; a dropped connection is not remembered
const pictures = new Map();
function picture(name) {
  if (!pictures.has(name)) {
    const img = new Image();
    img.src = `/cards/${name}.webp`;
    pictures.set(name, img.decode().then(() => img));
    pictures.get(name).catch(() => pictures.delete(name));
  }
  return pictures.get(name);
}

const surface = (w, h) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  return [canvas, canvas.getContext("2d")];
};

// Big figures. A canvas only gets this font's old-style ones, which hang below
// the line, so the straight ones come from a picture of all ten and the dot.
function drawFigures(ctx, sheet, text, { x, y, s, c, a, t = 0 }, foil) {
  const { em, top, height, cells } = layout.digits; // px in the picture
  const k = s / em;
  const track = t / k;
  const chars = [...text].map((d) => cells[d]).filter(Boolean);
  const width = chars.reduce((sum, cell) => sum + cell.w + track, 0);
  const stamp = (fill) => {
    const [canvas, pen] = surface(width + 20, height);
    let at = 0;
    for (const cell of chars) {
      pen.drawImage(sheet, cell.x, 0, cell.w, height, at, 0, cell.w, height);
      at += cell.w + track;
    }
    pen.globalCompositeOperation = "source-in";
    if (Array.isArray(fill)) {
      const metal = pen.createLinearGradient(0, height * 0.2, width * 0.3, height * 0.8);
      fill.forEach((stop, i) => metal.addColorStop(i / (fill.length - 1), stop));
      fill = metal;
    }
    pen.fillStyle = fill;
    pen.fillRect(0, 0, canvas.width, height);
    return canvas;
  };
  const put = (canvas, dx, dy) =>
    ctx.drawImage(canvas, x - width * k * a + dx, y - top * k + dy, canvas.width * k, height * k);
  // pressed into the paper: a light lower edge
  put(stamp(foil ? "#a8647f80" : "#ffffffd9"), 0.9, 1.9);
  put(stamp(foil || c), 0, 0);
}

export async function drawInviteCard(c, guestName, theme, origin = window.location.origin) {
  const text = cardText(c, guestName);
  const { runs, qr } = layout[theme.id][text.guest ? "to" : "plain"];
  await window.__fontsCss; // until this list is in, document.fonts.load finds nothing
  const [paper, digits, code] = await Promise.all([
    picture(theme.id + (text.guest ? "-to" : "")),
    picture("digits"),
    // drawn at its final size, so every square of the code sits on whole pixels
    qrDataUrl(qrLink(origin, guestName), qr.w * SCALE, theme.ink).then(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return img;
    }),
    ...runs.map(({ k, f }) => document.fonts.load(f.replace("$", "40px"), text[k]).catch(() => {})),
  ]);

  const [canvas, ctx] = surface(CARD_W * SCALE, CARD_H * SCALE);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(paper, 0, 0, canvas.width, canvas.height);
  ctx.drawImage(code, Math.round(qr.x * SCALE), Math.round(qr.y * SCALE));
  ctx.scale(SCALE, SCALE);
  // A Mac thickens small letters by itself, and the words in the pictures were
  // photographed on one. Any other device writes them bare, up to a fifth
  // lighter: written three times on the same spot they come within 7%
  const times = isApple() && !isIOS() ? 1 : 3;
  for (const run of runs) {
    if (run.n) {
      drawFigures(ctx, digits, text[run.k], run, theme.foil);
      continue;
    }
    const font = (size) => (ctx.font = run.f.replace("$", `${size}px`));
    font(run.s);
    const size = run.s * Math.min(1, run.w / ctx.measureText(text[run.k]).width); // long lines shrink
    font(size);
    ctx.fillStyle = run.c;
    // placed by its left edge: Safari centres Thai on a canvas too far right
    const left = run.x - ctx.measureText(text[run.k]).width * run.a;
    for (let n = times; n--; ) ctx.fillText(text[run.k], left, run.y);
  }
  return canvas;
}

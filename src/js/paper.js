// Procedural paper — generated in the browser, no image assets.
//  - paperTile(kind): seamless tile canvas ("cotton" for the site's paper
//    surfaces, "card" for the personal letter) — smooth stock, faint tooth
//  - applyPaperVars(): publishes the cotton tile as --paper-cotton on :root
//  - letterPaper(w, h, monogram): the personal letter's face (smooth card,
//    square-cut corners, couple's names in pressed rose-gold foil) and its shadow. The DOM
//    letter AND the WebGL card draw these same canvases, so the hand-off
//    between them is pixel-identical.
// Deterministic (seeded), so every guest gets the same sheet.

import { coupleNames, scriptNames } from "./config.js";
import { BLUE } from "./home.js";

export const TILE = 256; // CSS px per tile
export const LETTER_MARGIN = 90; // shadow room around the letter, CSS px
const SCALE = 2;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvas(w, h, scale = SCALE) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  // painted once, then read back (PNG/JPEG encode, WebGL upload): a CPU
  // canvas skips the GPU round-trip that made each encode a long task
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.scale(scale, scale);
  return { c, ctx };
}

// Run non-urgent work (texture builds, PNG encodes) once the page has
// painted and gone quiet. Safari has no requestIdleCallback — a short
// timeout stands in.
export function whenIdle(fn, timeout = 2500) {
  if (typeof requestIdleCallback === "function")
    return requestIdleCallback(() => fn(), { timeout });
  return setTimeout(fn, 600);
}

// Smooth wedding card stock — only a faint tooth up close. (Visible
// fibres / clouds / inclusions read as antique, not bridal.)
const STOCK = {
  cotton: { base: "#fdfaf4", tooth: 0.5, seed: 11 },
  card: { base: "#fffdf9", tooth: 0.6, seed: 23 },
};

const tiles = {};
export function paperTile(kind = "cotton") {
  if (tiles[kind]) return tiles[kind];
  const k = STOCK[kind];
  const { c, ctx } = canvas(TILE, TILE);
  const r = rng(k.seed);
  // fine tooth, written straight into pixels: ~5k sub-pixel specks drawn
  // as vector rects cost ~0.6 s of rasterising on a mid phone; as a plain
  // loop over ImageData it's a few ms. (Specks never cross the edge, so
  // the tile still tiles.)
  const n = c.width;
  const img = ctx.createImageData(n, n);
  const px = img.data;
  const base = k.base.match(/\w\w/g).map((h) => parseInt(h, 16));
  for (let i = 0; i < px.length; i += 4) {
    px[i] = base[0];
    px[i + 1] = base[1];
    px[i + 2] = base[2];
    px[i + 3] = 255;
  }
  const LIGHT = [255, 255, 255, 0.08 * k.tooth];
  const DARK = [110, 90, 80, 0.035 * k.tooth];
  for (let i = 0; i < TILE * TILE * 0.08; i++) {
    const [cr, cg, cb, a] = r() > 0.5 ? LIGHT : DARK;
    const at = (Math.floor(r() * n) + Math.floor(r() * n) * n) * 4;
    px[at] += (cr - px[at]) * a;
    px[at + 1] += (cg - px[at + 1]) * a;
    px[at + 2] += (cb - px[at + 2]) * a;
  }
  ctx.putImageData(img, 0, 0);
  tiles[kind] = c;
  return c;
}

export function applyPaperVars() {
  const c = paperTile("cotton");
  // the tile is opaque — JPEG encodes several times faster than PNG (and
  // smaller); q .92 keeps the faint tooth
  c.toBlob((b) => {
    if (!b) return;
    const url = URL.createObjectURL(b);
    const root = document.documentElement.style;
    root.setProperty("--paper-cotton", `url("${url}")`);
    root.setProperty("--paper-tile", `${TILE}px`);
  }, "image/jpeg", 0.92);
}

// ── Personal letter ──────────────────────────────────────────────────────

// Guillotine-cut sheet: corners are square to the eye (a hair of rounding
// from the blade, never an app-card radius)
const CARD_RADIUS = 1.5;
function cardEdge(w, h) {
  const p = new Path2D();
  p.roundRect(0.5, 0.5, w - 1, h - 1, CARD_RADIUS);
  return p;
}

// Rose gold, or blue steel at the groom's home
export const FOIL = BLUE ? ["#bdd0e8", "#7f9fca", "#54769f"] : ["#ecc9bd", "#c98f80", "#a86f63"];

// Safari puts Thai on a canvas to the right of where textAlign "center" says
// (iOS 26): measure the line and place it by its left edge instead
export function fillCentred(ctx, text, x, y, max = 1e4) {
  ctx.textAlign = "left";
  ctx.fillText(text, x - Math.min(ctx.measureText(text).width, max) / 2, y, max);
}

// Couple's names pressed in foil, top centre — the envelope's foil again
export function foilMonogram(ctx, w, text, size = w > 480 ? 38 : 31, y = size * 1.7) {
  const font = `400 ${size}px "Pinyon Script", cursive`;
  ctx.save();
  ctx.font = font;
  ctx.textAlign = "center";
  // the foil is pressed in: a hairline shadow under, a light edge above
  ctx.fillStyle = "rgba(90,60,55,0.18)";
  ctx.fillText(text, w / 2, y + size * 0.03);
  const g = ctx.createLinearGradient(0, y - size * 0.84, 0, y + size * 0.21);
  FOIL.forEach((stop, i) => g.addColorStop(i / 2, stop));
  ctx.fillStyle = g;
  ctx.fillText(text, w / 2, y);
  ctx.restore();
}

const NAME_INK = "#6d2c44";
// The couple's names as the page draws them (.name-lockup in garden.css, same
// proportions), on a canvas: about 2.2 × size tall, starting at y = top
export function drawNames(ctx, c, cx, top, size) {
  const put = (text, font, color, x, mid) => {
    ctx.font = font;
    ctx.fillStyle = color;
    const m = ctx.measureText(text);
    ctx.fillText(text, x(m.width), mid + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
  };
  const script = `400 ${size}px "Pinyon Script", cursive`;
  const amp = `italic 400 ${size * 0.5}px "Cormorant Garamond", serif`;
  ctx.save();
  ctx.textAlign = "left";
  ctx.font = amp;
  const gap = ctx.measureText("&").width + size * 0.05;
  ctx.font = script;
  const [first, second] = scriptNames(c).split(" & ");
  // "May" on top: "Non" stands lower and further along, clear of the tail of its "y"
  const [out, along, down] = c.home === "non" ? [0.575, 0.17, 0] : [0.6, 0.24, 0.22];
  const left = cx - (gap + ctx.measureText(second).width) / 2 + size * along;
  put(first, script, NAME_INK, (w) => cx - w / 2 - size * out, top + size * 0.43);
  put(second, script, NAME_INK, () => left + gap, top + size * (1.27 + down));
  put("&", amp, "#b98a99", () => left, top + size * (1.36 + down));
  put(coupleNames(c), `400 ${size * 0.19}px "Trirong", serif`, "#7d5a68", (w) => cx - w / 2, top + size * 2.12);
  ctx.restore();
}

const letterCache = new Map();
// → { face, shadow } canvases. face is w×h, shadow is (w+2M)×(h+2M), both
// at 2× — use them 1:1 on the letter's CSS box (shadow offset by −M).
export function letterPaper(w, h, monogram = "") {
  w = Math.round(w);
  h = Math.round(h);
  const key = `${w}x${h}:${monogram}`;
  if (letterCache.has(key)) return letterCache.get(key);
  const edge = cardEdge(w, h);

  const { c: face, ctx } = canvas(w, h);
  ctx.save();
  ctx.clip(edge);
  const tile = paperTile("card");
  const pat = ctx.createPattern(tile, "repeat");
  pat.setTransform(new DOMMatrix().scale(1 / SCALE));
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);
  if (monogram) foilMonogram(ctx, w, monogram);
  // hairline edge, like the cut edge of thick card catching the light
  ctx.strokeStyle = "rgba(80,60,70,0.10)";
  ctx.lineWidth = 1;
  ctx.stroke(edge);
  ctx.restore();

  const M = LETTER_MARGIN;
  // the shadow is all blur — 1× is indistinguishable and a quarter of the
  // pixels to paint and PNG-encode
  const SH = 1;
  const { c: shadow, ctx: s } = canvas(w + 2 * M, h + 2 * M, SH);
  // only the blurred shadow is painted: the shape sits far off-canvas
  // (shadowBlur, not ctx.filter — canvas filters need iOS 18+)
  const drop = (dy, blur, color) => {
    s.save();
    s.shadowColor = color;
    s.shadowBlur = blur * SH;
    s.shadowOffsetX = 10000 * SH;
    s.shadowOffsetY = dy * SH;
    s.translate(M - 10000, M);
    s.fill(edge);
    s.restore();
  };
  drop(16, 24, "rgba(60,40,50,0.16)");
  drop(1, 1.5, "rgba(60,40,50,0.10)");

  const out = { face, shadow, w, h };
  letterCache.set(key, out);
  return out;
}

// Canvas → object URL for CSS (async; resolves null if encoding fails)
export function canvasURL(c) {
  return new Promise((ok) =>
    c.toBlob((b) => ok(b ? URL.createObjectURL(b) : null)),
  );
}

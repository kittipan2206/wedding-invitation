// Procedural paper — generated in the browser, no image assets.
//  - paperTile(kind): seamless tile canvas ("cotton" for the site's paper
//    surfaces, "card" for the personal letter) — smooth stock, faint tooth
//  - applyPaperVars(): publishes the cotton tile as --paper-cotton on :root
//  - letterPaper(w, h, crest): the personal letter's face (smooth card,
//    square-cut corners, the couple's "&" in rose-gold foil, a crease) and its
//    shadow. The DOM letter AND the WebGL sheet draw these same canvases, so
//    the hand-off between them is pixel-identical.
//  - letterCover(w, h, names): its outside, seen while it is folded.
// Deterministic (seeded), so every guest gets the same sheet.

import { BLUE } from "./home.js";
import { curtainUp } from "./platform.js";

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

// Run non-urgent work (texture builds, PNG encodes) once the loader has made
// way and the page has gone quiet, one job at a time. Safari has no
// requestIdleCallback — a short timeout stands in.
const idle = (fn) =>
  window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 200);
let queue = curtainUp;
export function whenIdle(fn) {
  queue = queue.then(() => new Promise((next) => idle(() => (next(), fn()))));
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

// Pressed in foil: a hairline of shade where the paper dips, then the metal
function pressed(ctx, top, bottom, draw) {
  ctx.save();
  ctx.translate(0, 0.9);
  ctx.fillStyle = ctx.strokeStyle = "rgba(90,60,55,0.18)";
  draw();
  ctx.translate(0, -0.9);
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  FOIL.forEach((stop, i) => g.addColorStop(i / 2, stop));
  ctx.fillStyle = ctx.strokeStyle = g;
  draw();
  ctx.restore();
}

// The "&" of the couple's names is their mark: on the wax, at the head of the
// letter, on the loader and as the site's icon. Its outline stands once, in
// index.html (#crest), drawn around 0,0 and about 21 units tall
export const crestPath = () => document.getElementById("crest")?.getAttribute("d") || "";

function sheetOf(w, h) {
  const { c, ctx } = canvas(w, h);
  const pat = ctx.createPattern(paperTile("card"), "repeat");
  pat.setTransform(new DOMMatrix().scale(1 / SCALE));
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);
  return { c, ctx };
}

// What one sees of the letter while it is still folded: the names in foil,
// stepped as on the page (.name-lockup in garden.css), inside a hairline
export function letterCover(w, h, [first, second]) {
  const { c, ctx } = sheetOf(w, h);
  // where each line starts, in letter heights from the middle, and how far apart they stand
  const at = BLUE ? { a: -1.37, amp: -0.9, b: -0.5, step: 0.88, tail: 0.34 } : { a: -1.38, amp: -0.72, b: -0.22, step: 1.02, tail: 0 };
  const tall = 0.74 + at.step + at.tail;
  const s = Math.min((w - 72) / 2.76, (h - 66) / tall);
  const x = (n) => w / 2 + n * s;
  const top = (h - tall * s) / 2;
  const line = top + 0.74 * s;
  ctx.textAlign = "left";
  pressed(ctx, top, top + tall * s, () => {
    ctx.font = `400 ${s}px "Pinyon Script", cursive`;
    ctx.fillText(first, x(at.a), line);
    ctx.fillText(second, x(at.b), line + at.step * s);
    ctx.font = `italic 400 ${s * 0.5}px "Cormorant Garamond", serif`;
    ctx.fillText("&", x(at.amp), line + (at.step - 0.06) * s);
  });
  pressed(ctx, 0, h, () => {
    ctx.lineWidth = 0.8;
    ctx.strokeRect(11.5, 11.5, w - 23, h - 23);
  });
  return c;
}

const letterCache = new Map();
// → { face, shadow } canvases. face is w×h, shadow is (w+2M)×(h+2M), both
// at 2× — use them 1:1 on the letter's CSS box (shadow offset by −M).
export function letterPaper(w, h, crest = "") {
  w = Math.round(w);
  h = Math.round(h);
  const key = `${w}x${h}:${!!crest}`;
  if (letterCache.has(key)) return letterCache.get(key);
  const edge = cardEdge(w, h);

  const { c: face, ctx } = canvas(w, h);
  ctx.save();
  ctx.clip(edge);
  ctx.drawImage(sheetOf(w, h).c, 0, 0, w, h);
  // it came folded in half: the light still catches the crease
  const fold = ctx.createLinearGradient(0, h / 2 - 26, 0, h / 2 + 26);
  [[0, "rgba(120,95,90,0)"], [0.49, "rgba(120,95,90,0.035)"], [0.5, "rgba(120,95,90,0.09)"], [0.52, "rgba(255,255,255,0.9)"], [1, "rgba(255,255,255,0)"]]
    .forEach(([t, colour]) => fold.addColorStop(t, colour));
  ctx.fillStyle = fold;
  ctx.fillRect(0, h / 2 - 26, w, 52);
  if (crest) {
    const k = w > 480 ? 1.5 : 1.22;
    const y = w > 480 ? 62 : 50;
    const mark = new Path2D(crest);
    ctx.translate(w / 2, y);
    ctx.scale(k, k);
    pressed(ctx, -17, 17, () => {
      ctx.fill(mark);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.scale(1 / k, 1 / k);
    ctx.translate(-w / 2, -y);
  }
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

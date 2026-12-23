// Procedural paper — generated in the browser, no image assets.
//  - paperTile(kind): seamless tile canvas ("cotton" for the site's paper
//    surfaces, "card" for the personal letter) — smooth stock, faint tooth
//  - applyPaperVars(): publishes the cotton tile as --paper-cotton on :root
//  - letterPaper(w, h, monogram): the personal letter's face (smooth card,
//    square-cut corners, couple's names in pressed rose-gold foil) and its shadow. The DOM
//    letter AND the WebGL card draw these same canvases, so the hand-off
//    between them is pixel-identical.
// Deterministic (seeded), so every guest gets the same sheet.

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

// Couple's names pressed in rose-gold foil, top centre — the envelope's foil again
export const MONOGRAM_Y = 30; // CSS px from the top edge (baseline)
export function foilMonogram(ctx, w, text, size = 19, y = MONOGRAM_Y) {
  const font = `700 ${size}px "Charmonman", "Trirong", serif`;
  ctx.save();
  ctx.font = font;
  ctx.textAlign = "center";
  // the foil is pressed in: a hairline shadow under, a light edge above
  ctx.fillStyle = "rgba(90,60,55,0.18)";
  ctx.fillText(text, w / 2, y + size * 0.03);
  const g = ctx.createLinearGradient(0, y - size * 0.84, 0, y + size * 0.21);
  g.addColorStop(0, "#ecc9bd");
  g.addColorStop(0.5, "#c98f80");
  g.addColorStop(1, "#a86f63");
  ctx.fillStyle = g;
  ctx.fillText(text, w / 2, y);
  ctx.restore();
}

// The couple's names as the page draws them (.name-lockup in garden.css, same
// proportions), on a canvas. `rose` is the /garden/one-pink.webp image. The
// block is about 2.7 × size tall, starting at y = top.
export function drawNames(ctx, c, cx, top, size, rose) {
  const f = size * 0.92;
  const box = (w) => w + 1.1 * f; // the lines' side padding
  const baseline = (m, y) => y + f / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
  ctx.save();
  ctx.textAlign = "left";
  ctx.font = `italic 400 ${size * 2}px "Cormorant Garamond", serif`;
  const amp = ctx.measureText("&");
  ctx.fillStyle = "rgba(230,173,176,0.55)";
  ctx.fillText("&", cx - amp.width / 2, baseline(amp, top + 0.95 * f));
  ctx.font = `700 ${f}px "Charmonman", "Trirong", serif`;
  [
    [c.groom_name, -0.3, 0],
    [c.bride_name, 0.62, 1.06],
  ].forEach(([name, dx, dy]) => {
    const m = ctx.measureText(name);
    const left = cx - box(m.width) / 2 + dx * f;
    const y = top + dy * f;
    const ink = ctx.createLinearGradient(0, y, 0, y + 1.84 * f);
    ink.addColorStop(0.1, "#b0506f");
    ink.addColorStop(0.9, "#7a3049");
    ctx.fillStyle = ink;
    ctx.fillText(name, left + 0.15 * f, baseline(m, y + 0.62 * f));
    if (!dy) ctx.drawImage(rose, left + box(m.width) - 0.28 * f, y - 0.06 * f, 0.36 * f, 0.36 * f);
  });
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

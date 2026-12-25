// Real-3D envelope (three.js) — loaded lazily by main.js only when the
// envelope will actually play. Same story as the CSS envelope in envelope.js
// (which stays as the fallback):
//   idle float + tilt (light sweeps the wax and the foil)
//   → the seal lets go and swings up with the flap, whole
//   → the letter, folded in half, slides out; light runs along the foil names
//   → it comes forward, its front falls open and it lies EXACTLY on the DOM
//     letter's rect (unlit shader, same canvases) → the DOM takes over
//   → later: dissolve() melts overlay + paper away from the tap point with
//     a pastel watercolour edge, revealing the page underneath.
//
// Art direction: one cotton-paper stock for the whole envelope (a real
// flap is the same paper as the pocket — colour comes from light, not
// gradients), die-cut rounded corners, real cast shadows between the layers,
// a wax seal over a small posy (seal.js) and pressed rose-gold foil.
//
// World units = CSS pixels on the z=0 plane (camera distance derived from
// the fov), so DOM rects map straight into the scene.
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  BufferAttribute,
  BufferGeometry,
  PlaneGeometry,
  ShapeGeometry,
  Shape,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  MeshBasicMaterial,
  ShaderMaterial,
  CanvasTexture,
  PMREMGenerator,
  DirectionalLight,
  PointLight,
  HemisphereLight,
  SRGBColorSpace,
  NoColorSpace,
  NeutralToneMapping,
  BackSide,
  DoubleSide,
  FrontSide,
  Vector2,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import gsap from "gsap";
import { BLUE, garden } from "./home.js";
import { FOIL, LETTER_MARGIN, crestPath, fillCentred } from "./paper.js";
import { INK_PEN } from "./letter.js";
import { WAX, createSeal } from "./seal.js";

const W = 280;
const H = 200;
// drawn larger than its tap target (`w` px wide), as far as the screen allows
// (the loader in index.html draws the couple's mark to the same measure)
const zoom = (w) => Math.min((1.22 * w) / W, (innerWidth - 40) / W);
const TO_Y = 176; // baseline of the guest's name, clear of the wax seal
const FOLD = 0.58; // flap tip / pocket V depth, as a fraction of H
const CORNER = 5; // die-cut corner radius
const FOV = 30;
const MARGIN = LETTER_MARGIN; // px of shadow room around the letter
const SEAL_AT = H * FOLD - 2; // how far down the flap the wax sits
const POSY_W = 138; // scripts/garden/shots.js `sprig`: 3.5 seal radii tall
const POSY_H = 92;

// Layer heights: a sheet of paper apart
const Z_LETTER = 1;
const Z_POCKET = 2;
const Z_FLAP = 3.2;

const PAPER = BLUE ? "#f3f4f3" : "#f7f2ec"; // cotton stock: warm ivory, or white beside the blue
const NAMES = `"Pinyon Script", cursive`; // the couple, as on every page
const SCRIPT = `"Charm", "Trirong", serif`; // handwritten address (letter hand)

// asked for as soon as this file arrives, so the wax is never seen without its
// posy, nor the open flap without its flowers
const picture = (src) => {
  const img = Object.assign(new Image(), { src: garden(src) });
  return img.decode().then(() => img, () => null);
};
const posyReady = picture("/garden/sprig.webp");
const linerReady = picture("/garden/liner.webp");

// ── Canvas helpers ────────────────────────────────────────────────────────
function makeCanvas(w, h, scale = 2) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const ctx = c.getContext("2d");
  ctx.scale(scale, scale);
  return { c, ctx };
}

// Cheap deterministic PRNG so every guest gets the same seal and grain
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Cotton-paper fibres for a BUMP map: short soft strands, no dirt speckles
function fibres(ctx, w, h, density = 1, seed = 1) {
  const r = rng(seed);
  ctx.lineCap = "round";
  for (let i = 0; i < w * h * 0.004 * density; i++) {
    const x = r() * w;
    const y = r() * h;
    const a = r() * Math.PI * 2;
    const l = 3 + r() * 9;
    const up = r() > 0.5;
    ctx.strokeStyle = up
      ? `rgba(255,255,255,${0.05 + r() * 0.08})`
      : `rgba(0,0,0,${0.04 + r() * 0.07})`;
    ctx.lineWidth = 0.35 + r() * 0.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(a + 0.6) * l * 0.5,
      y + Math.sin(a + 0.6) * l * 0.5,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l,
    );
    ctx.stroke();
  }
}

// Very low-contrast cloudy mottling for colour maps (real stock is uneven)
function mottle(ctx, w, h, seed = 3) {
  const r = rng(seed);
  for (let i = 0; i < 26; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = 30 + r() * 70;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() > 0.5;
    g.addColorStop(0, dark ? "rgba(120,90,100,0.035)" : "rgba(255,255,255,0.05)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

function tex(canvas, color = true) {
  const t = new CanvasTexture(canvas);
  t.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  t.anisotropy = 4;
  return t;
}

// ShapeGeometry UVs are raw shape coords — normalise to the W×H box
function boxUVs(geo, w, h, ox = 0, oy = 0) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) - ox) / w + 0.5, (pos.getY(i) - oy) / h + 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

// Soft shadow texture of a shape: only the blurred shadow is painted (the
// shape itself is drawn far off-canvas). shadowBlur, not ctx.filter —
// canvas filters need iOS 18+.
function softShadow(w, h, pad, blur, color, draw) {
  const { c, ctx } = makeCanvas(w + pad * 2, h + pad * 2, 2);
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * 2;
  ctx.shadowOffsetX = 10000 * 2;
  ctx.translate(pad - 10000, pad);
  ctx.fillStyle = "#000";
  draw(ctx);
  return c;
}

// DOM-space point (top-left origin, y down) → envelope-local (centre, y up)
const L = (x, y) => [x - W / 2, H / 2 - y];

// Polygon with every corner rounded by r (pts in local coords)
function roundedShape(pts, r) {
  const s = new Shape();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[(i - 1 + n) % n];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[(i + 1) % n];
    const rr = Array.isArray(r) ? r[i] : r;
    const d1 = Math.hypot(px - cx, py - cy);
    const d2 = Math.hypot(nx - cx, ny - cy);
    const k1 = Math.min(rr, d1 / 2) / d1;
    const k2 = Math.min(rr, d2 / 2) / d2;
    const a = [cx + (px - cx) * k1, cy + (py - cy) * k1];
    const b = [cx + (nx - cx) * k2, cy + (ny - cy) * k2];
    if (i === 0) s.moveTo(...a);
    else s.lineTo(...a);
    s.quadraticCurveTo(cx, cy, ...b);
  }
  s.closePath();
  return s;
}

// Paper that turns about its top edge: a strip in rows, so that while it swings
// its far end can trail behind the way paper does, not like a board.
// `at` = how far below the fold each row lies, `half(y)` = half its width there
function hinged(at, half, uvAt, cols = 8) {
  const rows = at.length - 1;
  const len = at[rows];
  const n = at.length * (cols + 1);
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const uv = [];
  const index = [];
  for (let j = 0, i = 0; j <= rows; j++)
    for (let c = 0; c <= cols; c++, i++) {
      const x = half(at[j]) * ((c / cols) * 2 - 1);
      pos[i * 3] = x;
      uv.push(...uvAt(x, at[j]));
      if (j < rows && c < cols) index.push(i, i + cols + 1, i + cols + 2, i, i + cols + 2, i + 1);
    }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("normal", new BufferAttribute(nor, 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(index);
  // a = angle at the fold (0 hangs down, π lies folded up), k = how much less
  // the far end has turned. → where a spot `s` from the fold is, and its angle
  const spot = (a, k, s) => {
    const c = k / len;
    const p = a - c * s;
    return Math.abs(c) < 1e-5
      ? { a, y: -s * Math.cos(a), z: s * Math.sin(a) }
      : { a: p, y: (Math.sin(p) - Math.sin(a)) / c, z: (Math.cos(p) - Math.cos(a)) / c };
  };
  const set = (a, k) => {
    for (let j = 0, i = 0; j <= rows; j++) {
      const p = spot(a, k, at[j]);
      for (let c = 0; c <= cols; c++, i++) {
        pos[i * 3 + 1] = p.y;
        pos[i * 3 + 2] = p.z;
        nor[i * 3 + 1] = Math.sin(p.a);
        nor[i * 3 + 2] = Math.cos(p.a);
      }
    }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  };
  set(0, 0);
  return { geo, set, spot };
}

const PAPER_VERT = /* glsl */ `
  varying vec2 vUv;
  varying float vUp; // how far this spot faces the ceiling
  void main() {
    vUv = uv;
    vUp = normalize(normalMatrix * normal).y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// a premultiplied picture (setLetterPaper): sampled the other way, its see-through
// edge comes out as a dark line round the sheet
const PICK_GLSL = /* glsl */ `
  vec4 pick(sampler2D map, vec2 uv) {
    vec4 c = texture2D(map, uv);
    return vec4(c.rgb / max(c.a, 0.004), c.a);
  }
`;

const DISSOLVE_GLSL = /* glsl */ `
  uniform float uRadius;   // dissolve front radius (px), -1 = off
  uniform vec2 uOrigin;    // CSS px, top-left origin
  uniform vec2 uView;      // viewport CSS px
  uniform float uDpr;
  vec2 cssPos() {
    vec2 fc = gl_FragCoord.xy / uDpr;
    return vec2(fc.x, uView.y - fc.y);
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * vnoise(p); p *= 2.07; a *= 0.5; }
    return v;
  }
  // returns alpha multiplier; tints col with pigment near the wet edge
  float dissolve(inout vec3 col) {
    if (uRadius < 0.0) return 1.0;
    vec2 pos = cssPos();
    float n = fbm(pos * 0.011);
    float edge = length(pos - uOrigin) - uRadius + (n - 0.5) * 170.0;
    if (edge < 0.0) discard;
    // pastel pigment bleeding along the front (pink → lilac → blue)
    float hue = fbm(pos * 0.004 + 7.0);
    vec3 pink = ${BLUE ? "vec3(0.827, 0.890, 0.957)" : "vec3(0.949, 0.827, 0.859)"};
    vec3 lilac = vec3(0.851, 0.812, 0.902);
    vec3 blue = vec3(0.780, 0.863, 0.945);
    vec3 pig = hue < 0.5 ? mix(pink, lilac, hue * 2.0) : mix(lilac, blue, hue * 2.0 - 1.0);
    float wet = 1.0 - smoothstep(0.0, 60.0, edge);
    float rim = 1.0 - smoothstep(0.0, 6.0, edge); // darker "coffee ring" line
    // granulation: pigment settles unevenly in the paper tooth
    float gran = 0.85 + 0.3 * vnoise(pos * 0.45);
    col = mix(col, pig * (1.0 - 0.14 * rim), clamp((wet * 0.7 + rim * 0.35) * gran, 0.0, 1.0));
    return smoothstep(0.0, 3.0, edge);
  }
`;

// Must match #envelope-overlay's CSS background (radial, farthest-corner)
const BG_GLSL = /* glsl */ `
  vec3 overlayBg(vec2 pos) {
    vec2 c = uView * 0.5;
    float t = clamp(length((pos - c) / (c * 1.41421356)), 0.0, 1.0);
    return ${BLUE ? "mix(vec3(0.976, 0.988, 0.996), vec3(0.824, 0.886, 0.949), t)" : "mix(vec3(1.0, 0.953, 0.925), vec3(0.965, 0.851, 0.847), t)"};
  }
`;

// The letter. Unlit: lying open it must match the DOM letter it hands over to,
// so everything that shades it is gone by then
const SHEET_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying float vUp;
  uniform sampler2D uFace;  // inside: paper.js letterPaper(), what the DOM draws
  uniform sampler2D uCover; // outside, seen while folded: paper.js letterCover()
  uniform float uDim;       // still in the envelope's shade
  uniform float uHang;      // 1 = the front half hangs over the other, 0 = open
  uniform float uLight;     // how far the light has run along the foil
  ${PICK_GLSL}
  ${DISSOLVE_GLSL}
  // paper in shade keeps the warmth of the table it lies on
  vec3 shaded(vec3 c, float s) { return c * mix(vec3(1.0), ${BLUE ? "vec3(0.42, 0.48, 0.60)" : "vec3(0.60, 0.49, 0.43)"}, s); }
  void main() {
    vec4 c;
    if (gl_FrontFacing) {
      c = pick(uFace, vUv);
      float up = clamp(vUv.y * 2.0 - 1.0, 0.0, 1.0); // from the crease to the top edge
      float under = uHang * 0.42 * (1.0 - 0.75 * up) * step(0.5, vUv.y);
      c.rgb = shaded(c.rgb, under + 0.2 * abs(vUp));
    } else {
      vec2 q = vec2(vUv.x, 1.0 - vUv.y * 2.0);
      c = pick(uCover, q);
      // foil is the only colour on the ivory. It lies pale in the shade…
      float foil = smoothstep(0.035, 0.15, max(max(c.r, c.g), c.b) - min(min(c.r, c.g), c.b));
      float run = q.x * 0.82 + (1.0 - q.y) * 0.18;
      vec3 pale = mix(vec3(1.0, 0.992, 0.976), c.rgb, 0.3);
      vec3 metal = mix(c.rgb, pale, smoothstep(uLight - 0.2, uLight, run));
      // …until the light runs over it, a glint at its head
      float head = exp(-pow((run - uLight + 0.1) / 0.06, 2.0));
      metal = mix(metal, ${BLUE ? "vec3(0.80, 0.88, 0.97)" : "vec3(0.98, 0.85, 0.79)"}, 0.75 * head);
      c.rgb = shaded(mix(c.rgb, metal, foil), 0.5 * abs(vUp)); // this side turns to the floor
    }
    c.rgb = shaded(c.rgb, uDim);
    c.a *= dissolve(c.rgb);
    if (c.a < 0.003) discard;
    gl_FragColor = c;
  }
`;

// …and the shadow it casts on the table, baked by paper.js as well
const FALL_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uMap;
  uniform float uAlpha;
  ${PICK_GLSL}
  ${DISSOLVE_GLSL}
  void main() {
    vec4 c = pick(uMap, vUv);
    c.a *= uAlpha * dissolve(c.rgb);
    if (c.a < 0.003) discard;
    gl_FragColor = c;
  }
`;

// Full-screen overlay background for the dissolve
const BG_FRAG = /* glsl */ `
  ${DISSOLVE_GLSL}
  ${BG_GLSL}
  void main() {
    vec3 c = overlayBg(cssPos());
    float a = dissolve(c);
    gl_FragColor = vec4(c, a);
  }
`;

// ── Scene ─────────────────────────────────────────────────────────────────
export async function createEnvelopeScene(overlay) {
  const body = overlay.querySelector(".envelope-body");
  if (!body) return null;
  const coupleText = overlay.querySelector(".env-couple")?.textContent || "";
  const toEl = overlay.querySelector(".env-to");
  const toText =
    toEl && toEl.style.display !== "none" ? toEl.textContent.trim() : "";
  // Thai glyphs come from Trirong / Plex Thai — load them before painting
  // (after the async web-font stylesheet has declared them)
  await window.__fontsCss;
  await Promise.all([
    document.fonts.load(`400 27px ${NAMES}`, coupleText),
    document.fonts.load(`400 16px ${SCRIPT}`, toText || "ถึง"),
    document.fonts.load(`italic 400 20px "Cormorant Garamond"`, "&"), // paper.js letterCover
    document.fonts.ready,
  ]).catch(() => {});
  const posyImg = await posyReady;

  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  // Neutral keeps pastel paper colours true instead of clipping to white
  // (the unlit letter skips tone mapping, so it stays DOM-exact)
  renderer.toneMapping = NeutralToneMapping;
  const canvas = renderer.domElement;
  canvas.className = "env3d-canvas";
  canvas.setAttribute("aria-hidden", "true");
  // below the DOM letter (z 9) and skip button (z 10)
  // 100%, not 100vh: with the browser's bars showing, 100vh is taller than the
  // screen (innerHeight) and stretched the envelope
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:8;";

  const scene = new Scene();
  // near plane far from the eye: depth precision for layers ~1px apart
  const camera = new PerspectiveCamera(FOV, 1, 300, 6000);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  // warm sky / cool floor bounce — soft daylight on a table
  scene.add(new HemisphereLight(0xfff8f0, 0xd9d2dc, 0.4));

  const env = new Group();
  scene.add(env);

  // Key light rides with the envelope so its shading stays put while it floats.
  // No shadow map: layer shadows are baked (crisper, and cheaper on phones)
  const key = new DirectionalLight(0xfff6ee, 1.35);
  key.position.set(-150, 230, 420);
  env.add(key);
  env.add(key.target);
  // wanders a little and follows the tilt — this is what plays over the wax
  const glint = new PointLight(0xfff1ea, 0.8, 0, 0);
  scene.add(glint);

  const disposables = [];
  const track = (x) => (disposables.push(x), x);
  // a baked shadow, laid between two layers
  const shade = (c, w, h, x, y, z) => {
    const m = new Mesh(
      track(new PlaneGeometry(w, h)),
      track(new MeshBasicMaterial({ map: track(tex(c)), transparent: true, depthWrite: false })),
    );
    m.position.set(x, y, z);
    env.add(m);
    return m;
  };

  // ── back panel (the envelope's inside, seen past the open flap) ──
  {
    const { c, ctx } = makeCanvas(W, H);
    ctx.fillStyle = BLUE ? "#e2e6ea" : "#ebe4dd"; // same stock, in the envelope's own shade
    ctx.fillRect(0, 0, W, H);
    mottle(ctx, W, H, 11);
    const shape = roundedShape([L(0, 0), L(W, 0), L(W, H), L(0, H)], CORNER);
    const m = track(
      new MeshStandardMaterial({ map: track(tex(c)), roughness: 0.95 }),
    );
    const back = new Mesh(track(boxUVs(new ShapeGeometry(shape, 6), W, H)), m);
    env.add(back);
  }

  // ── front pocket: plain stock, with the guest's name or the couple's ──
  {
    const { c, ctx } = makeCanvas(W, H, 3);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
    mottle(ctx, W, H, 5);

    // bump: pillow (a letter inside) + fibres + pressed foil
    const bump = makeCanvas(W, H, 2);
    const b = bump.ctx;
    const pg = b.createRadialGradient(W / 2, H * 0.62, 10, W / 2, H * 0.62, W * 0.62);
    pg.addColorStop(0, "#9a9a9a");
    pg.addColorStop(1, "#727272");
    b.fillStyle = pg;
    b.fillRect(0, 0, W, H);
    fibres(b, W, H, 1.2, 7);

    // PBR map: G = roughness, B = metalness (three's channel convention)
    const pbr = makeCanvas(W, H, 3);
    pbr.ctx.fillStyle = "rgb(0,235,0)";
    pbr.ctx.fillRect(0, 0, W, H);

    // addressed to a guest: only their name, by hand and as large as it fits.
    // Otherwise the couple's names in foil.
    ctx.textAlign = pbr.ctx.textAlign = b.textAlign = "center";
    if (toText) {
      // pen ink: slightly transparent so the paper tooth shows
      ctx.fillStyle = INK_PEN;
      ctx.font = `400 27px ${SCRIPT}`;
      const size = Math.max(16, Math.min(27, (27 * (W - 40)) / ctx.measureText(toText).width));
      ctx.font = `400 ${size}px ${SCRIPT}`;
      fillCentred(ctx, toText, W / 2, TO_Y, W - 40);
      b.fillStyle = "rgba(0,0,0,0.2)";
      b.font = ctx.font;
      fillCentred(b, toText, W / 2, TO_Y, W - 40);
    } else {
      const fs = 28;
      const textY = 178;
      const font = `400 ${fs}px ${NAMES}`;
      ctx.font = pbr.ctx.font = b.font = font;
      // foil: warm rose-gold; env reflections do the rest
      const fg = ctx.createLinearGradient(0, textY - fs, 0, textY + 2);
      FOIL.forEach((stop, i) => fg.addColorStop(i / 2, stop));
      ctx.fillStyle = fg;
      ctx.fillText(coupleText, W / 2, textY, W - 40);
      pbr.ctx.fillStyle = "rgb(0,70,255)";
      pbr.ctx.fillText(coupleText, W / 2, textY, W - 40);
      b.fillStyle = "rgba(0,0,0,0.5)"; // foil is pressed into the paper
      b.fillText(coupleText, W / 2, textY, W - 40);
    }

    // reaches 5px up under the flap: edge to edge, the letter inside showed
    // through the seam as dark specks
    const shape = roundedShape(
      [L(0, 0), L(W / 2, H * FOLD - 5), L(W, 0), L(W, H), L(0, H)],
      [CORNER, 10, CORNER, CORNER, CORNER],
    );
    const pbrTex = track(tex(pbr.c, false));
    const m = track(
      new MeshPhysicalMaterial({
        map: track(tex(c)),
        bumpMap: track(tex(bump.c, false)),
        bumpScale: 1.4,
        roughnessMap: pbrTex,
        metalnessMap: pbrTex,
        roughness: 1,
        metalness: 1,
        sheen: 0.25,
        sheenRoughness: 0.8,
        sheenColor: 0xffffff,
      }),
    );
    const pocket = new Mesh(track(boxUVs(new ShapeGeometry(shape, 10), W, H)), m);
    pocket.position.z = Z_POCKET;
    env.add(pocket);
    // …and the shade its mouth throws on the letter behind it
    const c2 = softShadow(W, H, 10, 3, "rgba(70,45,45,0.3)", (s) => {
      s.beginPath();
      s.moveTo(0, 0);
      s.lineTo(W / 2, H * FOLD - 7);
      s.lineTo(W, 0);
      s.lineTo(W, H);
      s.lineTo(0, H);
      s.fill();
    });
    shade(c2, W + 20, H + 20, 0, 0.5, Z_POCKET - 0.3);
  }

  // ── flap: same stock + patterned liner, turning on the top edge ──
  const flap = new Group();
  flap.position.y = H / 2;
  env.add(flap);
  // It reaches past the pocket's V, and its blunt point past the middle of the
  // wax: from behind, the liner leaves only a rim of the wax showing
  const FH = 132;
  const BLUNT = [14.55, 13.7]; // where the rounding of the point begins: half its width, and how far up
  const FL = FH - BLUNT[1] / 2;
  const flapPaper = hinged(
    // rows close together at the rounded corners and towards the tip
    [0, 0.6, 1.8, ...Array.from({ length: 28 }, (_, j) => FL * Math.sin((((j + 1) / 28) * Math.PI) / 2))],
    (s) =>
      s < FH - BLUNT[1]
        ? Math.min((W / 2) * (1 - s / FH), W / 2 - CORNER + Math.sqrt(CORNER ** 2 - Math.max(0, CORNER - s) ** 2))
        : BLUNT[0] * Math.sqrt(Math.max(0, (2 * (FH - s)) / BLUNT[1] - 1)),
    (x, s) => [x / W + 0.5, 1 - s / FL],
  );
  let linerMat;
  {
    const front = makeCanvas(W, FL, 3);
    front.ctx.fillStyle = PAPER;
    front.ctx.fillRect(0, 0, W, FL);
    mottle(front.ctx, W, FL, 9);
    // cut edge catching the light along both diagonals
    front.ctx.strokeStyle = "rgba(255,255,255,0.6)";
    front.ctx.lineWidth = 0.7;
    front.ctx.beginPath();
    front.ctx.moveTo(1, 0.5);
    front.ctx.lineTo(W / 2, FH - 1);
    front.ctx.lineTo(W - 1, 0.5);
    front.ctx.stroke();
    const fb = makeCanvas(W, FL, 2);
    fb.ctx.fillStyle = "#808080";
    fb.ctx.fillRect(0, 0, W, FL);
    fibres(fb.ctx, W, FL, 1.2, 13);
    const fm = track(
      new MeshPhysicalMaterial({
        map: track(tex(front.c)),
        bumpMap: track(tex(fb.c, false)),
        bumpScale: 1.4,
        roughness: 0.9,
        side: FrontSide,
        sheen: 0.25,
        sheenRoughness: 0.8,
        sheenColor: 0xffffff,
      }),
    );

    // liner: lilac tissue printed with fine ivory florets
    const liner = makeCanvas(W, FL, 3);
    const lc = liner.ctx;
    lc.fillStyle = BLUE ? "#d3e0ef" : "#ddd3e6";
    lc.fillRect(0, 0, W, FL);
    lc.strokeStyle = "rgba(255,253,250,0.75)";
    lc.fillStyle = "rgba(255,253,250,0.75)";
    lc.lineWidth = 0.5;
    const step = 18;
    for (let row = 0, y = 6; y < FL + step; y += step * 0.866, row++) {
      for (let x = row % 2 ? step / 2 : 0; x < W + step; x += step) {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + row;
          lc.beginPath();
          lc.ellipse(
            x + Math.cos(a) * 2.6,
            y + Math.sin(a) * 2.6,
            2.2,
            1.1,
            a,
            0,
            Math.PI * 2,
          );
          lc.stroke();
        }
        lc.beginPath();
        lc.arc(x, y, 0.7, 0, Math.PI * 2);
        lc.fill();
      }
    }
    linerMat = track(
      new MeshStandardMaterial({
        map: track(tex(liner.c)),
        roughness: 0.85,
        side: BackSide,
      }),
    );
    // its own light: tissue in shade must not go grey as the flap swings
    linerMat.emissive.setScalar(0.66);
    linerMat.emissiveMap = linerMat.map;
    linerMat.color.setScalar(0.34);
    // printed flowers — drawn over the plain florets once they arrive
    linerReady.then((print) => {
      if (!print) return;
      const k = Math.max(W / print.width, FL / print.height);
      lc.drawImage(print, (W - print.width * k) / 2, 0, print.width * k, print.height * k);
      linerMat.map.needsUpdate = true;
    });
    track(flapPaper.geo);
    flap.add(new Mesh(flapPaper.geo, fm), new Mesh(flapPaper.geo, linerMat));
  }

  // Baked shadows of the closed flap on the pocket: a tight one that says how
  // close the paper lies, a wide one that says it is lifting
  const flapShades = [[3, 0.3, 1.2], [9, 0.2, 5]].map(([blur, dark, drop], i) => {
    const pad = blur * 3;
    const c = softShadow(W, FH, pad, blur, `rgba(80,52,58,${dark})`, (ctx) => {
      ctx.moveTo(3, 0);
      ctx.lineTo(W - 3, 0);
      ctx.lineTo(W / 2 + BLUNT[0], FH - BLUNT[1]);
      ctx.quadraticCurveTo(W / 2, FH, W / 2 - BLUNT[0], FH - BLUNT[1]);
      ctx.fill();
    });
    return shade(c, W + pad * 2, FH + pad * 2, 0, H / 2 - FH / 2 - drop, Z_POCKET + 0.2 + i * 0.2);
  });

  // ── what holds it shut: a little posy under pearl wax, both on the flap ──
  const held = new Group();
  flap.add(held);
  const crest = new Path2D(crestPath());
  const seal = createSeal({ color: BLUE ? WAX.blue : WAX.rose, letter: (ctx) => ctx.fill(crest) });
  seal.position.z = 0.6;
  seal.rotation.z = -0.1; // pressed by hand, never perfectly square
  held.add(seal);
  track(seal);
  if (posyImg) {
    const t = tex(posyImg);
    t.needsUpdate = true;
    const m = new MeshBasicMaterial({ map: track(t), transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, forceSinglePass: true });
    const posy = new Mesh(track(new PlaneGeometry(POSY_W, POSY_H)), track(m));
    posy.position.z = 0.4;
    held.add(posy);
  }
  let heldShade;
  {
    const pad = 12;
    const c = softShadow(POSY_W, POSY_H, pad, 2.6, BLUE ? "rgba(35,45,70,0.42)" : "rgba(78,44,44,0.42)", (ctx) => {
      if (posyImg) ctx.drawImage(posyImg, 0, 0, POSY_W, POSY_H);
      ctx.beginPath();
      ctx.arc(POSY_W / 2, POSY_H / 2, 25, 0, Math.PI * 2);
      ctx.fill();
    });
    heldShade = shade(c, POSY_W + pad * 2, POSY_H + pad * 2, 1.6, H / 2 - SEAL_AT - 2.6, Z_FLAP + 0.2);
  }

  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  // a = how far the flap has turned (π = folded right up), k = how far its tip trails
  const swing = { a: 0, k: 0 };
  function setFlap() {
    const { a } = swing;
    const k = Math.min(swing.k, 0.85 * a); // or the tip would bend into the pocket
    const half = a / Math.PI;
    flapPaper.set(a, k);
    const at = flapPaper.spot(a, k, SEAL_AT);
    held.position.set(0, at.y, at.z);
    held.rotation.x = -at.a;
    // past upright it drops behind the letter's layer, so the letter rises in front
    flap.position.z = Z_FLAP - (Z_FLAP + 0.6) * smooth(0.5, 0.75, half);
    flapShades[0].material.opacity = 1 - smooth(0, 0.14, half);
    flapShades[1].material.opacity = 1 - smooth(0.12, 0.5, half);
    flapShades[1].position.y = H / 2 - FH / 2 - 5 - 26 * smooth(0, 0.5, half);
    heldShade.material.opacity = 1 - smooth(0, 0.1, half);
    linerMat.color.setScalar(0.34 + 0.12 * smooth(0.5, 1, half));
  }
  setFlap();

  // ── the letter, folded in half with the couple's names outwards. It is the
  // very sheet the guest is about to read (setLetterPaper) ──
  const melt = {
    uRadius: { value: -1 },
    uOrigin: { value: new Vector2() },
    uView: { value: new Vector2() },
    uDpr: { value: dpr },
  };
  const sheetU = {
    ...melt,
    uFace: { value: null },
    uCover: { value: null },
    uDim: { value: 0.14 },
    uHang: { value: 1 },
    uLight: { value: -0.3 },
  };
  const fallU = { ...melt, uMap: { value: null }, uAlpha: { value: 0 } };
  const sheetMat = track(
    new ShaderMaterial({
      uniforms: sheetU,
      vertexShader: PAPER_VERT,
      fragmentShader: SHEET_FRAG,
      transparent: true,
      side: DoubleSide,
    }),
  );
  const letter = new Group(); // the crease lies on its origin
  const upper = new Mesh(track(new PlaneGeometry(1, 0.5)), sheetMat);
  const lower = new Mesh(new BufferGeometry(), sheetMat);
  const fall = new Mesh(
    track(new PlaneGeometry(1, 1)),
    track(
      new ShaderMaterial({
        uniforms: fallU,
        vertexShader: PAPER_VERT,
        fragmentShader: FALL_FRAG,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    ),
  );
  {
    const uv = upper.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5 + uv.getY(i) / 2);
  }
  letter.add(fall, upper, lower);
  letter.visible = false;
  env.add(letter);
  const size = { w: 1, h: 1 };
  let halfSheet;
  const fold = { a: Math.PI, k: 0 }; // as the flap: π = still folded, 0 = open
  function setFold() {
    halfSheet.set(fold.a, fold.k);
    const hang = smooth(0.12, 0.8, fold.a / Math.PI);
    sheetU.uHang.value = hang;
    lower.position.z = 0.5 * hang;
    const below = Math.max(0, -halfSheet.spot(fold.a, fold.k, size.h / 2).y);
    fall.scale.set(size.w + 2 * MARGIN, (size.h + 2 * MARGIN) * (0.5 + below / size.h), 1);
    fall.position.y = (size.h / 2 - below) / 2;
  }

  // Soft ambient shadow on the table, and a tight one hugging the paper's edge
  let ambient;
  let contact;
  {
    const { c, ctx } = makeCanvas(256, 128, 1);
    ctx.scale(2, 1); // ellipse: circle in a 128×128 box stretched wide
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(70,45,55,0.20)");
    g.addColorStop(0.55, "rgba(70,45,55,0.08)");
    g.addColorStop(1, "rgba(70,45,55,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    ambient = shade(c, W * 1.35, H * 0.95, 8, -22, -30);
    const cs = softShadow(W, H, 20, 5, "rgba(60,40,45,0.32)", (ctx) => {
      ctx.beginPath();
      ctx.roundRect(0, 0, W, H, CORNER);
      ctx.fill();
    });
    contact = shade(cs, W + 40, H + 40, 1.5, -3, -2);
  }

  // dissolve background quad (only visible during dissolve)
  const bg = new Mesh(
    track(new PlaneGeometry(1, 1)),
    track(
      new ShaderMaterial({
        uniforms: melt,
        vertexShader: PAPER_VERT,
        fragmentShader: BG_FRAG,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    ),
  );
  bg.visible = false;
  bg.renderOrder = -1;
  scene.add(bg);

  // ── layout: camera so that z=0 is 1 unit = 1 CSS px; envelope over the
  // DOM tap target ──
  let vw = 0;
  let vh = 0;
  let top = 0; // of the overlay, in the window (above it when edge to edge)
  let eye = 0; // how far away the camera stands
  const home = { x: 0, y: 0 };
  function layout() {
    vw = overlay.clientWidth;
    vh = overlay.clientHeight;
    top = overlay.getBoundingClientRect().top;
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    eye = vh / 2 / Math.tan(((FOV / 2) * Math.PI) / 180);
    camera.position.set(0, 0, eye);
    camera.updateProjectionMatrix();
    const r = body.getBoundingClientRect();
    home.x = r.left + r.width / 2 - vw / 2;
    home.y = vh / 2 - (r.top - top + r.height / 2);
    bg.scale.set(vw, vh, 1);
    melt.uView.value.set(vw, vh);
    env.scale.setScalar(zoom(r.width));
  }
  layout();
  const watch = new ResizeObserver(layout);
  watch.observe(overlay);
  // where a DOM rect's middle lies in the scene
  const middle = (r) => ({
    x: r.left + r.width / 2 - vw / 2,
    y: vh / 2 - (r.top - top + r.height / 2),
  });

  // ── render loop + idle life ──
  let paused = false;
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  const alive = { v: 1 }; // 1 = floating, 0 = held still
  const shift = { x: 0, y: 0, z: 0 }; // the envelope's own way through the opening
  const press = { v: 0 };
  let raf = 0;
  const t0 = performance.now();
  function frame(now) {
    const t = (now - t0) / 1000;
    tilt.x += (tilt.tx - tilt.x) * 0.08;
    tilt.y += (tilt.ty - tilt.y) * 0.08;
    env.position.x = home.x + shift.x;
    env.position.y = home.y + shift.y + Math.sin(t * 1.4) * 4 * alive.v;
    env.position.z = shift.z - 16 * press.v;
    held.scale.setScalar(1 - 0.045 * press.v);
    // faces the pointer: right → turns right, up → tips up (top recedes)
    env.rotation.y = tilt.x * 0.22 + Math.sin(t * 0.55) * 0.02 * alive.v;
    env.rotation.x = tilt.y * 0.18 + Math.cos(t * 0.45) * 0.015 * alive.v;
    // light hangs up-left of the viewer; it drifts, and tilting sweeps it
    glint.position.set(
      home.x - 90 - tilt.x * 260 + Math.sin(t * 0.8) * 150 * alive.v,
      home.y + 150 + tilt.y * 220,
      300,
    );
    if (!paused) renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  // The first picture is the slow one: every texture goes to the graphics chip
  // (a third of a second on an iPhone). It is drawn here, behind the loader,
  // not while the "&" is on its way to the wax
  renderer.compile(scene, camera);
  await Promise.race([linerReady, new Promise((r) => setTimeout(r, 100))]);
  overlay.appendChild(canvas);
  overlay.classList.add("env3d");
  frame(performance.now());
  const gl = renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // answers once the chip is done

  // ── API ──
  function setTilt(nx, ny) {
    tilt.tx = Math.max(-1, Math.min(1, nx));
    tilt.ty = Math.max(-1, Math.min(1, ny));
  }

  // The loader hands over: the envelope comes up under the couple's mark, and
  // only starts to float once that has become the seal
  function enter() {
    gsap.from(shift, { y: -34, z: -70, duration: 0.8, ease: "power3.out" });
    gsap.fromTo(alive, { v: 0 }, { v: 1, duration: 1.6, delay: 0.8, ease: "sine.inOut" });
  }

  // Plays the opening; resolves once the letter lies open on `target` (a
  // DOMRect of the DOM letter) looking exactly like it.
  function open(target) {
    gsap.killTweensOf([shift, alive]);
    const z = env.scale.x;
    letter.visible = true;
    // clear of the pocket's shoulders before it comes forward
    const out = H / 2 - 10;
    // and the whole of it stays on a short screen
    const roof = vh / 2 - 12 - home.y - (out + (size.h / 2) * letter.scale.x) * z;
    return new Promise((resolve) => {
      gsap
        .timeline({
          onUpdate: () => (setFlap(), setFold()),
          onComplete: () => {
            env.visible = false; // it lies behind the open letter by now
            resolve();
          },
        })
        .to(tilt, { tx: 0, ty: 0, duration: 0.3 }, 0)
        .to(alive, { v: 0, duration: 0.4 }, 0)
        // a thumb on the wax, and it lets go of the pocket
        .to(press, { v: 1, duration: 0.11, ease: "power2.out" }, 0)
        .to(press, { v: 0, duration: 0.32, ease: "power2.out" }, 0.11)
        // the flap goes over with everything on it; the tip trails, runs on, settles
        .to(swing, { a: Math.PI * 1.07, duration: 1, ease: "sine.inOut" }, 0.1)
        .to(swing, { k: 0.95, duration: 0.42, ease: "sine.inOut" }, 0.13)
        .to(swing, { k: -0.24, duration: 0.46, ease: "sine.inOut" }, 0.55)
        .to(swing, { k: 0.08, duration: 0.5, ease: "sine.inOut" }, 1.01)
        // the letter is drawn out while the envelope sinks to make room
        .to(letter.position, { y: out, duration: 0.92, ease: "power2.inOut" }, 0.8)
        .to(shift, { x: 0, y: Math.min(-46 * z, roof), z: 0, duration: 1.3, ease: "sine.inOut" }, 0.4)
        .to(sheetU.uDim, { value: 0, duration: 0.7, ease: "none" }, 0.95)
        .to(sheetU.uLight, { value: 1.4, duration: 1.05, ease: "sine.inOut" }, 1.15)
        .call(liftOff, null, 1.72)
        .add(fly(target), 1.72);
    });
  }

  function liftOff() {
    scene.attach(letter); // keep world transform, now free of the envelope
    sheetMat.depthTest = false;
    [fall, upper, lower].forEach((m, i) => (m.renderOrder = 9 + i));
  }

  // The letter comes forward and its front half falls open; the envelope goes
  // behind it, until the open sheet covers it
  function fly(target) {
    const to = middle(target);
    const z = env.scale.x;
    const D = 0.86;
    // with its flap up, posy and all, it is 350 tall and its middle 74 above the pocket's
    const small = Math.min(0.9, (target.width - 24) / (W * z), (target.height - 20) / (350 * z));
    return gsap
      .timeline({ defaults: { duration: D, ease: "power2.inOut" } })
      .to(letter.position, { ...to, z: 0 }, 0)
      .to(letter.scale, { x: 1, y: 1, z: 1 }, 0)
      .to(letter.rotation, { x: -0.13, y: 0, z: 0, duration: D * 0.45, ease: "sine.inOut" }, 0)
      .to(letter.rotation, { x: 0, duration: D * 0.55, ease: "sine.inOut" }, D * 0.45)
      .to(fold, { a: 0, duration: 0.9 }, 0.12)
      .to(fold, { k: -0.8, duration: 0.5, ease: "sine.inOut" }, 0.12)
      .to(fold, { k: 0, duration: 0.4, ease: "sine.inOut" }, 0.62)
      .to(fallU.uAlpha, { value: 1, ease: "power1.inOut" }, 0.12)
      .to(shift, { x: to.x / small - home.x, y: to.y / small - 74 * z - home.y, z: eye * (1 - 1 / small) }, 0)
      .to([ambient.material, contact.material], { opacity: 0, duration: 0.45 }, 0);
  }

  // Hide the drawn letter the frame the DOM one becomes visible
  function handOff() {
    letter.visible = false;
    env.visible = false;
    paused = true;
    renderer.clear();
  }

  // Overlay + blank paper melt away from `tap` (CSS px). The caller makes the
  // DOM overlay/paper transparent so only the text floats above.
  function dissolve(tap, paperRect, dur = 1.2) {
    const origin = { x: tap.x, y: tap.y - top };
    const maxR =
      Math.max(
        Math.hypot(origin.x, origin.y),
        Math.hypot(vw - origin.x, origin.y),
        Math.hypot(origin.x, vh - origin.y),
        Math.hypot(vw - origin.x, vh - origin.y),
      ) + 120;
    // paper back on screen, exactly where the DOM letter is now
    const at = middle(paperRect);
    letter.position.set(at.x, at.y, 0);
    letter.rotation.set(0, 0, 0);
    letter.scale.setScalar(paperRect.width / size.w);
    letter.visible = true;
    bg.visible = true;
    paused = false;
    melt.uRadius.value = -40;
    melt.uOrigin.value.set(origin.x, origin.y);
    // paint now, in the same task the DOM paper turns transparent — waiting
    // for the next rAF would flash the page through for one frame
    renderer.render(scene, camera);
    return new Promise((resolve) => {
      gsap.to(melt.uRadius, {
        value: maxR,
        duration: dur,
        ease: "power3.inOut",
        onComplete: resolve,
      });
    });
  }

  function dispose() {
    cancelAnimationFrame(raf);
    watch.disconnect();
    gsap.killTweensOf([tilt, alive, shift]);
    lower.geometry.dispose();
    disposables.forEach((d) => d.dispose?.());
    scene.environment?.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    overlay.classList.remove("env3d");
  }

  // The sheet itself (paper.js letterPaper + letterCover), folded into the envelope
  function setLetterPaper({ face, shadow, cover, w, h }) {
    [[sheetU.uFace, face], [sheetU.uCover, cover], [fallU.uMap, shadow]].forEach(([u, c]) => {
      u.value = track(tex(c, false)); // sampled raw → exact sRGB like the DOM
      u.value.premultiplyAlpha = true;
      renderer.initTexture(u.value);
    });
    Object.assign(size, { w, h });
    upper.scale.set(w, h, 1);
    upper.position.y = h / 4;
    lower.geometry.dispose();
    halfSheet = hinged(
      Array.from({ length: 25 }, (_, j) => (j / 24) * (h / 2)),
      () => w / 2,
      (x, s) => [x / w + 0.5, 0.5 - s / h],
      1,
    );
    lower.geometry = halfSheet.geo;
    const k = Math.min((W - 28) / w, 176 / (h / 2));
    letter.scale.setScalar(k);
    letter.position.set(0, H / 2 - 14 - (h / 2) * k, Z_LETTER);
    setFold();
  }

  return { setTilt, enter, open, handOff, dissolve, dispose, setLetterPaper };
}

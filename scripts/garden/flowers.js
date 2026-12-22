// Garden studio — flowers modelled petal by petal. Offline only: render.mjs
// photographs them into public/garden/*.webp, the site never loads this.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const C = (h) => new THREE.Color(h);
const GOLD = Math.PI * (3 - Math.sqrt(5));

// One petal, hinged at the origin: y = up the flower's axis, z = outward.
// tilt 0 = upright, PI/2 = lying flat.
export function petal(o) {
  const { L = 1, W = 0.4, k = 1.5, e = 0.55, tilt = 0.6, bend = 0.3, curl = 0, cup = 0.5, ruffle = 0, freq = 3, notch = 0, fold = 0, r0 = 0.04, y0 = 0, wrap = 0, tuck = 0, seed = 1, colors, vein = 0.08, nu = 22, nv = 16 } = o;
  const r = rng(Math.floor(seed * 9973) + 7), p1 = r() * 6.28, p2 = r() * 6.28, p3 = r() * 6.28;
  const [cb, cm, ct] = colors.map(C), pos = [], col = [], idx = [], c = new THREE.Color();
  let py = y0, pz = r0; const line = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, a = tilt + bend * u + curl * Math.pow(ss(0.5, 1, u), 1.5);
    line.push([py, pz, a]); py += (Math.cos(a) * L) / nu; pz += (Math.sin(a) * L) / nu;
  }
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = 1 - Math.pow(1 - i / nu, 1.7), v = (j / nv) * 2 - 1, w = W * Math.pow(Math.sin(Math.PI * Math.pow(u * 0.985 + 0.012, k)), e), vx = (v * w) / W; // vx: true sideways position, so ruffles never pinch at the tip
    const cut = 1 - notch * Math.exp(-Math.pow(vx / 0.3, 2)) * Math.pow(u, 5), uu = u * cut * nu, q = Math.min(nu - 1, Math.floor(uu)), f = uu - q;
    const y = lerp(line[q][0], line[q + 1][0], f), z = lerp(line[q][1], line[q + 1][1], f), a = lerp(line[q][2], line[q + 1][2], f);
    const n = cup * w * v * v + fold * w * Math.abs(v)
      + ruffle * L * (v * v * u * u * Math.sin(freq * vx * 2.2 + p1 + u * 5) + Math.pow(u, 5) * Math.sin(freq * vx * 1.7 + p2))
      + 0.012 * L * Math.sin(u * 7 + p3 + v * 3);
    // inside normal = toward the axis when upright, up when flat
    let X = w * v * (1 - 0.12 * cup * v * v), Z = z - Math.cos(a) * n;
    // wrap: bend the petal round the flower's axis so shells nest, never slice
    if (wrap) { const rad = Math.max(Z, 0.02) + 0.05, phi = Math.max(-1.9, Math.min(1.9, X / rad)), q = rad + tuck * v; X = lerp(X, Math.sin(phi) * q, wrap); Z = lerp(Z, Math.cos(phi) * q - 0.05, wrap); }
    pos.push(X, y + Math.sin(a) * n, Z);
    c.copy(cb).lerp(cm, ss(0, 0.45, u)).lerp(ct, ss(0.45, 1, u));
    const st = 1 - vein * (0.5 + 0.5 * Math.sin(v * 31 + p1 + Math.sin(u * 3 + p2) * 1.4)) * (1 - u * 0.5) - vein * 0.5 * (0.5 + 0.5 * Math.sin(v * 67 + p3));
    col.push(c.r * st, c.g * st, c.b * st);
    if (i < nu && j < nv) { const m = i * (nv + 1) + j; idx.push(m, m + 1, m + nv + 1, m + 1, m + nv + 2, m + nv + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const paint = (g, hex, f) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), c = C(hex); for (let i = 0; i < n; i++) { const s = f ? f(g.attributes.position, i) : 1; a.set([c.r * s, c.g * s, c.b * s], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv"); return g; };
const ball = (r, hex, x, y, z) => paint(new THREE.IcosahedronGeometry(r, 1), hex).translate(x, y, z);
export const merge = (gs) => flat(gs);
const flat = (gs) => mergeGeometries(gs.map((g) => { const h = g.index ? g.toNonIndexed() : g; h.deleteAttribute("uv"); return h; }));
export const tube = (pts, r, hex) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, r, 7), hex);

const heart = (n, R, h, cols, seed, s = 0.034) => { const r = rng(seed), out = []; for (let i = 0; i < n; i++) { const t = Math.sqrt((i + 0.5) / n), a = i * GOLD; out.push(ball(s * (0.75 + r() * 0.5), cols[Math.floor(r() * cols.length)], Math.cos(a) * R * t, h * (1 - t * t * 0.8) + r() * 0.02, Math.sin(a) * R * t)); } return out; };
const stamens = (n, R, h, fil, tip, seed) => { const r = rng(seed), out = []; for (let i = 0; i < n; i++) { const a = r() * 6.283, q = R * (0.35 + r() * 0.65), y = h * (0.7 + r() * 0.5), x = Math.cos(a) * q, z = Math.sin(a) * q; out.push(tube([new THREE.Vector3(x * 0.15, 0, z * 0.15), new THREE.Vector3(x * 0.6, y * 0.6, z * 0.6), new THREE.Vector3(x, y, z)], 0.006, fil)); out.push(ball(0.024, tip, x, y, z)); } return out; };

// ── species ── every one opens along +y with a radius of about 1
// layered garden rose / peony; open 0 (bud) → 1 (full). Petals are nested
// shells: radius and tilt only ever grow outward, one edge tucked under.
export function rose({ seed = 1, open = 1, n = 40, colors, ruffle = 0.03, W = 0.56, nu = 22, nv = 16 }) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), late = ss(0, 1, open * 1.7 - (1 - t) * 0.7), s = 0.98 + r() * 0.05;
    const cc = colors.map((h) => "#" + C(h).multiplyScalar(s).getHexString());
    out.push(petal({ L: lerp(0.42, 1.0, Math.pow(t, 0.75)) * lerp(0.9, 1, late), W: lerp(0.2, W, Math.pow(t, 0.75)), k: 1.9, e: 0.42,
      tilt: lerp(0.0, 0.2, t) + late * lerp(0.05, 1.12, Math.pow(t, 1.25)), bend: lerp(-0.35, -0.2, t) - (1 - late) * 0.3, curl: late * lerp(0.35, 0.95, t), cup: lerp(0.05, 0.3, t) * late,
      ruffle: ruffle * lerp(0.35, 1, t) * lerp(0.4, 1, late), freq: 2.2 + r() * 1.6, r0: lerp(0.012, 0.2, Math.pow(t, 0.8)), y0: lerp(0.05, -0.06, t), wrap: lerp(1, 0.45, t * late), tuck: lerp(0.02, 0.05, t), seed: seed + i * 1.37, colors: cc, vein: 0.045, nu, nv }).rotateY(i * GOLD + (r() - 0.5) * 0.16));
  }
  out.push(paint(new THREE.SphereGeometry(0.2, 12, 8), colors[0]).scale(1, 0.7, 1).translate(0, 0.05, 0)); // no see-through heart
  return flat(out);
}
export function cosmos({ seed = 1, colors, center = ["#f2b53c", "#e79a2b", "#f7cf62"], n = 8 }) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) out.push(petal({ L: 0.94 + r() * 0.1, W: 0.37 + r() * 0.03, k: 1.95, e: 0.62, tilt: 1.12 + (i % 2) * 0.12 + r() * 0.12, bend: 0.12, curl: 0.18 + r() * 0.25, cup: 0.22, ruffle: 0.03, freq: 5, notch: 0.04, r0: 0.09, seed: seed + i * 2.1, colors, vein: 0.13 }).rotateY((i / n) * Math.PI * 2 + (r() - 0.5) * 0.12));
  return flat([...out, ...heart(130, 0.19, 0.12, center, seed + 5)]);
}
export function anemone({ seed = 1, colors, tip = "#5b3a54", mid = "#6b4a63", n = 11 }) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) { const q = i / n; out.push(petal({ L: 0.82 + q * 0.18, W: 0.42, k: 1.6, e: 0.5, tilt: 0.78 + q * 0.42 + r() * 0.1, bend: 0.12, curl: 0.1 + r() * 0.2, cup: 0.42, ruffle: 0.035, freq: 3, notch: 0.05, r0: 0.07, y0: -q * 0.04, seed: seed + i * 1.7, colors, vein: 0.08 }).rotateY(i * GOLD)); }
  return flat([...out, ...heart(70, 0.12, 0.13, [mid, tip], seed + 2, 0.03), ...stamens(52, 0.34, 0.2, mid, tip, seed + 3)]);
}
export function blossom({ seed = 1, colors, tip = "#e8a23a" }) {
  const r = rng(seed), out = [];
  for (let i = 0; i < 5; i++) out.push(petal({ L: 0.95, W: 0.5, k: 1.55, e: 0.48, tilt: 1.0 + r() * 0.16, bend: 0.1, curl: 0.12, cup: 0.38, ruffle: 0.03, freq: 3, notch: 0.12, r0: 0.05, seed: seed + i * 3.1, colors, vein: 0.06 }).rotateY((i / 5) * Math.PI * 2 + (r() - 0.5) * 0.1));
  return flat([...out, ...stamens(20, 0.3, 0.26, "#f3d9c4", tip, seed + 3), ball(0.05, "#d9d08a", 0, 0.03, 0)]);
}
// hydrangea-like dome of tiny four-petal florets
export function cloudbloom({ seed = 1, palette, n = 90 }) {
  const r = rng(seed), out = [], up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / n) * 1.05, q = Math.sqrt(Math.max(0, 1 - y * y)), d = new THREE.Vector3(Math.cos(i * GOLD) * q, y, Math.sin(i * GOLD) * q).normalize(), col = palette[Math.floor(r() * palette.length)], g = [];
    for (let j = 0; j < 4; j++) g.push(petal({ L: 0.2, W: 0.105, k: 1.35, e: 0.5, tilt: 1.2 + r() * 0.2, bend: 0.1, cup: 0.3, r0: 0.008, seed: i + j, colors: col, nu: 6, nv: 6, vein: 0.03 }).rotateY((j * Math.PI) / 2 + 0.2));
    const f = flat([...g, ball(0.02, "#f7efc4", 0, 0.012, 0)]); f.rotateY(r() * 3).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)).translate(d.x * 0.76, d.y * 0.62, d.z * 0.76); out.push(f);
  }
  return flat(out);
}
export const leaf = (o) => petal({ L: 1, W: 0.26, k: 1.05, e: 0.95, tilt: 0.5, bend: 0.7, cup: 0, fold: 0.4, ruffle: 0.012, freq: 5, vein: 0.07, r0: 0, ...o });

// a stem along pts carrying leaves in pairs; kind: euca (round, silvery) | sprig (long) | fern
export function stem(pts, { seed = 1, kind = "sprig", n = 9, size = 0.34, colors, bark = "#8a9a78", tipBud } = {}) {
  const cv = new THREE.CatmullRomCurve3(pts), r = rng(seed), out = [tube(pts, 0.014, bark)], z = new THREE.Vector3(0, 1, 0);
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 0.4), p = cv.getPoint(t), d = cv.getTangent(t), s = size * (kind === "fern" ? Math.sin(Math.PI * (0.12 + t * 0.8)) : lerp(1, 0.5, t)) * (0.85 + r() * 0.3);
    for (const side of [0, 1]) {
      const g = kind === "euca" ? petal({ L: s, W: s * 0.46, k: 1.2, e: 0.5, tilt: 0.95 + r() * 0.35, bend: 0.25, cup: 0.25, r0: 0.01, seed: i + side * 9, colors, vein: 0.03, nu: 10, nv: 8 })
        : leaf({ L: s, W: s * (kind === "fern" ? 0.13 : 0.24), tilt: 0.75 + r() * 0.35, bend: 0.4 + r() * 0.3, seed: i + side * 9, colors, nu: 12, nv: 8 });
      g.rotateY(side * Math.PI + (kind === "euca" ? i * 1.2 : (r() - 0.5) * 0.7) + Math.PI / 2).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(z, d)).translate(p.x, p.y, p.z); out.push(g);
    }
  }
  if (tipBud) { const p = cv.getPoint(1); out.push(tipBud.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(z, cv.getTangent(1))).translate(p.x, p.y, p.z)); }
  return flat(out);
}
// airy filler: thin twigs ending in tiny balls
export function gyp({ seed = 1, n = 34, hex = ["#fffaf3", "#fdeef0"], bark = "#a9b697" }) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) { const a = (r() - 0.5) * 1.5, b = (r() - 0.5) * 0.9, l = 0.65 + r() * 0.5, e = new THREE.Vector3(Math.sin(a) * l, Math.cos(a) * l, Math.sin(b) * l * 0.6); out.push(tube([new THREE.Vector3(), new THREE.Vector3(e.x * 0.35, e.y * 0.55, e.z * 0.4), e], 0.005, bark)); for (let k = 0; k < 3; k++) out.push(ball(0.032 + r() * 0.02, hex[k % 2], e.x + (r() - 0.5) * 0.1, e.y + (r() - 0.5) * 0.1, e.z + (r() - 0.5) * 0.06)); }
  return flat(out);
}

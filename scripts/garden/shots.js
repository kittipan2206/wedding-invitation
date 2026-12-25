import { satun } from "./satun.js";
// What to photograph. Each shot returns { scene, w, h, view } — view = world
// height of the frame; a big rose is about 1 unit in radius.
export const PAL = {
  blush: ["#f0949f", "#f9c3c8", "#fde4e0"], rose: ["#d4627f", "#ec94a9", "#f9cad2"], peach: ["#ee8f6e", "#fab999", "#fde0cc"], cream: ["#f0cf95", "#fbebcb", "#fffaf0"],
  lilac: ["#9d84cf", "#c5b1ea", "#e6dbf8"], sky: ["#7fa6e0", "#aecbf3", "#dbe9fb"], butter: ["#eeb042", "#fad67c", "#fdeebb"], mint: ["#7dbf9d", "#b4dfc6", "#e2f5e8"], white: ["#eadfce", "#fdf8f1", "#ffffff"],
};
// The groom's home has the same garden grown in blue (studio.html?pal=blue)
const BLUE = new URLSearchParams(location.search).get("pal") === "blue";
if (BLUE) Object.assign(PAL, {
  blush: ["#6f9fd2", "#a6caec", "#deedfa"], rose: ["#41699f", "#7299cb", "#bcd3ec"], peach: ["#8fb2d8", "#c4dbf0", "#edf5fc"],
  lilac: ["#7f98d0", "#b3c6eb", "#e3ebf9"], sky: ["#5f9fce", "#a0cdea", "#ddf0f9"], butter: ["#e6bd6a", "#f7dfa6", "#fdf3d6"],
});
export const LEAF = { sage: ["#7d9b7c", "#9db795", "#bfd0ae"], deep: ["#4f7a5c", "#6b9670", "#92b586"], silver: ["#8faea2", "#b2cabb", "#d3e0d2"], olive: ["#8c9a5c", "#aab878", "#cfd6a0"] };

const kit = (F, T, mat) => {
  const scene = new T.Scene(), Y = new T.Vector3(0, 1, 0), V = (x, y, z = 0) => new T.Vector3(x, y, z);
  // face: direction the flower looks; spin: turn about its own axis
  const put = (g, x, y, z, s, face = [0, 0.2, 1], spin = 0) => { const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.scale.setScalar(s); m.quaternion.setFromUnitVectors(Y, V(...face).normalize()).multiply(new T.Quaternion().setFromAxisAngle(Y, spin)); m.position.set(x, y, z); scene.add(m); return m; };
  const lay = (g, x, y, z, s, rot) => { const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.scale.setScalar(s); m.rotation.z = rot; m.position.set(x, y, z); scene.add(m); };
  const sprig = (kind, seed, col, bend = 0.4, o = {}) => F.stem([V(0, 0), V(bend * 0.4, 1, 0.15), V(bend, 2, 0.05)], { kind, seed, colors: LEAF[col], n: 9, size: 0.5, ...o });
  const greens = [sprig("euca", 1, "silver", 0.35), sprig("euca", 2, "sage", -0.4), sprig("sprig", 3, "deep", 0.5, { size: 0.6 }), sprig("sprig", 4, "sage", -0.5, { size: 0.55 }), sprig("fern", 5, "olive", 0.7, { n: 16, size: 0.5 }), sprig("fern", 6, "deep", -0.6, { n: 16, size: 0.48 }), F.gyp({ seed: 7 }), F.gyp({ seed: 8 })];
  return { scene, V, put, lay, greens, sprig };
};
const blooms = (F, tone) => {
  const [a, b, c, d] = tone;
  return {
    big: [F.rose({ seed: 3, colors: PAL[a] }), F.rose({ seed: 8, colors: PAL[b], n: 60, ruffle: 0.05, W: 0.46 }), F.rose({ seed: 21, colors: PAL[c], n: 58, ruffle: 0.06, W: 0.48 }), F.rose({ seed: 14, colors: PAL.cream, n: 40 })],
    mid: [F.cloudbloom({ seed: 7, palette: [PAL[d], PAL.lilac, PAL.white] }), F.anemone({ seed: 5, colors: PAL.white }), F.cosmos({ seed: 4, colors: PAL[d] }), F.rose({ seed: 31, colors: PAL[b], n: 34, open: 0.72 }), F.cosmos({ seed: 9, colors: PAL[a] }), F.rose({ seed: 33, colors: PAL.cream, n: 34, open: 0.66 })],
    small: [F.blossom({ seed: 2, colors: PAL[a] }), F.blossom({ seed: 6, colors: PAL.white }), F.rose({ seed: 41, colors: PAL[c], n: 26, open: 0.42 }), F.blossom({ seed: 12, colors: PAL[d] }), F.cosmos({ seed: 17, colors: PAL.white })],
  };
};
// a bouquet hugging the bottom-left corner, thinning along both edges
function corner(F, T, mat, { seed, tone, reachX = 7.4, reachY = 6.4, thick = 2.5, w = 1300, h = 1150 }) {
  const k = kit(F, T, mat), B = blooms(F, tone), r = F.rng(seed), view = 8, vw = (view * w) / h, ox = -vw / 2, oy = -view / 2, done = [];
  const spine = (t) => t < 0 ? [0.55 * (1 - Math.abs(t)) + 0.15, -t * reachY] : [t * reachX, 0.55 * (1 - t) + 0.15];
  for (let i = 0; i < 900; i++) {
    const t = r() * 2 - 1, a = Math.abs(t), [sx, sy] = spine(t), th = thick * Math.pow(1 - a, 0.75) + 0.12, q = Math.pow(r(), 0.8) * th, x = sx + (t < 0 ? q : q * 0.25), y = sy + (t < 0 ? q * 0.25 : q);
    const kind = i < 90 ? "big" : i < 380 ? "mid" : "small", s = (kind === "big" ? 1.12 : kind === "mid" ? 0.72 : 0.4) * (0.85 + r() * 0.3) * (1 - a * 0.42);
    if (kind === "big" && a > 0.5) continue; if (a > 0.86 && kind !== "small") continue;
    if (done.some((d) => Math.hypot(d.x - x, d.y - y) < (d.s + s) * 0.74)) continue;
    done.push({ x, y, s, kind, t });
  }
  for (const d of done) { const set = B[d.kind], lean = Math.hypot(d.x, d.y) / 9; k.put(set[Math.floor(r() * set.length)], ox + d.x, oy + d.y, (d.kind === "big" ? 0 : d.kind === "mid" ? 0.35 : 0.6) + r() * 0.25, d.s, [0.12 + lean * 0.7 + (r() - 0.5) * 0.5, 0.18 + lean * 0.55 + (r() - 0.5) * 0.5, 1], r() * 6); }
  for (let i = 0; i < 78; i++) { const t = (i / 77) * 2 - 1, a = Math.abs(t), [sx, sy] = spine(t * 0.97), th = thick * Math.pow(1 - a, 0.75), q = th * (0.35 + r() * 0.6);
    const out = t < 0 ? lerpA(-1.15, 0.35, a) : lerpA(-0.6, -1.95, a); k.lay(k.greens[Math.floor(r() * 8)], ox + sx + (t < 0 ? q * 0.85 : q * 0.2), oy + sy + (t < 0 ? q * 0.2 : q * 0.85), -0.9 - r() * 0.6, (0.62 + r() * 0.42) * (1 - a * 0.25), out + (r() - 0.5) * 0.9); }
  return { scene: k.scene, w, h, view };
}
const lerpA = (a, b, t) => a + (b - a) * t;
// greenery hanging in from the top-left corner with a few small blooms
function hang(F, T, mat, { seed, tone, lean = 0, w = 1000, h = 900 }) {
  const k = kit(F, T, mat), B = blooms(F, tone), r = F.rng(seed), view = 7, vw = (view * w) / h, ox = -vw / 2, oy = view / 2;
  for (let i = 0; i < 46; i++) { const t = r(), l = 1 - t, x = t * vw * 0.74 * (0.5 + r() * 0.5), y = -Math.pow(r(), 1.6) * 3.4 * l; k.lay(k.greens[Math.floor(r() * 6)], ox + x, oy + y + 0.35, -0.5 - r() * 0.8, 0.8 + r() * 0.55, Math.PI + Math.min(lean ? lean * (1 - (2.7 * x) / vw) : 9, 0.75 - t * 0.55 + (r() - 0.5) * 0.8)); }
  const done = []; for (let i = 0; i < 260 && done.length < 17; i++) { const x = Math.pow(r(), 1.3) * vw * 0.7, y = Math.pow(r(), 1.3) * 3.6 * (1 - x / (vw * 0.78)), s = (0.62 - x * 0.05) * (0.6 + r() * 0.5); if (s < 0.2 || done.some((d) => Math.hypot(d.x - x, d.y - y) < (d.s + s) * 0.82)) continue; done.push({ x, y, s }); const set = s > 0.5 ? B.mid : B.small; k.put(set[Math.floor(r() * set.length)], ox + x, oy - y, 0.2 + r() * 0.4, s, [0.3 + (r() - 0.5) * 0.5, -0.25 + (r() - 0.5) * 0.4, 1], r() * 6); }
  return { scene: k.scene, w, h, view };
}
// nothing but green: the bed the guests' own flowers grow out of
function grass(F, T, mat, { seed, colors, n = 1350, w = 3600, h = 310, tall = 2.6, view = 2.4 }) {
  const k = kit(F, T, mat), r = F.rng(seed), vw = (view * w) / h, b = -view / 2;
  for (let i = 0; i < n; i++) {
    const z = -2 + (i / n) * 4, x = (r() - 0.5) * (vw + 1), wave = 0.7 + 0.3 * Math.sin(x * 0.55 + seed), L = tall * wave * (0.45 + r() * 0.6) * (1.1 - (i / n) * 0.45);
    k.lay(F.leaf({ L, W: 0.05 + r() * 0.05, tilt: 0.02 + r() * 0.18, bend: 0.25 + r() * 0.7, seed: i, colors: LEAF[colors[Math.floor(r() * colors.length)]], nu: 10, nv: 6 }), x, b - 0.25, z, 1, (r() - 0.5) * 0.9);
    if (i % 9 === 0) k.lay(k.greens[Math.floor(r() * 6)], x, b - 0.5, z, 0.7 + r() * 0.5, (r() - 0.5) * 0.8);
  }
  return { scene: k.scene, w, h, view };
}
function meadow(F, T, mat, { seed, tone, n = 230, w = 2400, h = 760, tall = 3.3, view = 5 }) {
  const k = kit(F, T, mat), B = blooms(F, tone), r = F.rng(seed), vw = (view * w) / h, b = -view / 2;
  const heads = [B.mid[2], B.mid[4], B.mid[1], B.small[0], B.small[1], B.small[3], B.small[4], F.cosmos({ seed: 23, colors: PAL.butter }), B.small[2], B.big[0], B.big[1], B.mid[0]], heads0 = [];
  for (let i = 0; i < n; i++) {
    const near = i / n, x = (r() - 0.5) * (vw + 1), wave = 0.78 + 0.22 * Math.sin(x * 0.8 + seed), y = b + tall * wave * (1.08 - near * 0.72) * (0.72 + r() * 0.42), z = -3 + near * 5, bend = (r() - 0.5) * 0.7, j = near > 0.72 && r() > 0.4 ? 9 + Math.floor(r() * 3) : Math.floor(r() * 9);
    const sz = (j > 8 ? 0.62 : 0.4) * (0.75 + r() * 0.5); if (heads0.some((d) => Math.hypot(d.x - x, d.y - y) < (d.s + sz) * 0.8 && Math.abs(d.z - z) < 0.9)) continue; heads0.push({ x, y, z, s: sz });
    const st = new T.Mesh(F.tube([k.V(x - bend, b - 0.6, z), k.V(x - bend * 0.3, (b + y) / 2, z), k.V(x, y, z)], 0.022, near > 0.5 ? "#8aa777" : "#a5bc93"), mat); st.castShadow = st.receiveShadow = true; k.scene.add(st);
    k.put(heads[j], x, y, z + 0.04, sz, [(r() - 0.5) * 0.9, 0.35 + r() * 0.75, 1], r() * 6);
    if (i % 2) k.lay(k.greens[Math.floor(r() * 8)], x + (r() - 0.5), b - 0.4, z - 0.2, 0.75 + r() * 0.7, (r() - 0.5) * 0.7);
    for (let g = 0; g < 2; g++) { const hh = 1.1 + r() * 1.7 * wave; const l = F.leaf({ L: hh, W: 0.045 + r() * 0.03, tilt: 0.02 + r() * 0.16, bend: 0.3 + r() * 0.5, seed: i + g, colors: LEAF[["sage", "olive", "deep", "silver"][Math.floor(r() * 4)]], nu: 10, nv: 4 }); k.lay(l.rotateY(r() * 6), x + (r() - 0.5) * 1.4, b - 0.3, z + (r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.25); }
  }
  return { scene: k.scene, w, h, view };
}
// flowers and greenery strung along a path of [x, y] points. thick(s) = how
// lush it is at s (0 → 1 along the path); size = the biggest head there.
function garland(F, T, mat, { seed, tone, pts, thick, size = 0.7, tries = 1500, greens = 90, leafy = 0.75, inset = -0.25, bare = 0.24, floor = -99, w, h, view, heads = true, ghost = false }) {
  const k = kit(F, T, mat), B = blooms(F, tone), r = F.rng(seed), done = [], len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const at = (s) => { const d = s * len.at(-1); let i = 1; while (i < len.length - 1 && len[i] < d) i++; const u = (d - len[i - 1]) / (len[i] - len[i - 1]), [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay); return { x: ax + (bx - ax) * u, y: ay + (by - ay) * u, nx: -(by - ay) / l, ny: (bx - ax) / l }; };
  if (heads) for (let i = 0; i < tries; i++) {
    const s = r(), th = thick(s); if (th < bare) continue;
    const p = at(s), o = (r() - 0.5) * 2 * th, kind = i < tries * 0.12 ? "big" : i < tries * 0.45 ? "mid" : "small", z = size * (kind === "big" ? 1 : kind === "mid" ? 0.64 : 0.36) * (0.8 + r() * 0.4) * Math.min(1, 0.45 + th * 0.6);
    if (kind === "big" && th < 0.6) continue;
    const x = p.x + p.nx * o, y = p.y + p.ny * o; if (y - z < floor || done.some((d) => Math.hypot(d.x - x, d.y - y) < (d.s + z) * 0.7)) continue;
    done.push({ x, y, s: z, at: 1 - Math.abs(2 * s - 1) }); const set = B[kind]; const m = k.put(set[Math.floor(r() * set.length)], x, y, (kind === "big" ? 0 : kind === "mid" ? 0.3 : 0.5) + r() * 0.2, z, [p.nx * o * 0.5 + (r() - 0.5) * 0.5, p.ny * o * 0.5 + 0.15 + (r() - 0.5) * 0.4, 1], r() * 6); if (ghost) k.scene.remove(m);
  }
  for (let i = 0; i < greens; i++) { const s = r(), th = Math.max(0.2, thick(s)), p = at(s), side = r() > 0.5 ? 1 : -1, a = Math.atan2(-p.nx * side, p.ny * side) + (r() - 0.5) * 1.9; k.lay(k.greens[Math.floor(r() * 8)], p.x + p.nx * side * inset, p.y + p.ny * side * inset, -0.9 - r() * 0.6, leafy * (0.55 + r() * 0.5) * Math.min(1, 0.5 + th * 0.5), a); }
  // where every flower sits, in thousandths of the picture: x, y, radius, and
  // how far up the garland it is (feet 0 → top 1000), so the site can open them one by one
  const vw = (view * w) / h, mil = (v) => Math.round(v * 1000);
  return { scene: k.scene, w, h, view, marks: done.map((d) => [mil(d.x / vw + 0.5), mil(0.5 - d.y / view), mil(d.s / view), mil(d.at)]) };
}
// an arch outline: up the left post, over the top, down the right one
const archPath = (a, h, foot = 0) => { const p = []; if (foot) p.push([-a + foot, -h / 2]); p.push([-a, -h / 2], [-a, h / 2 - a]); for (let i = 1; i < 40; i++) { const t = Math.PI * (1 - i / 40); p.push([Math.cos(t) * a, h / 2 - a + Math.sin(t) * a]); } p.push([a, h / 2 - a], [a, -h / 2]); if (foot) p.push([a - foot, -h / 2]); return p; };
// part of an ellipse, degrees anticlockwise from 3 o'clock
const arcPath = (rx, ry, from, to) => Array.from({ length: 50 }, (_, i) => { const t = ((from + ((to - from) * i) / 49) * Math.PI) / 180; return [Math.cos(t) * rx, Math.sin(t) * ry]; });
const bump = (s, c, wd) => Math.exp(-(((s - c) / wd) ** 2));
// printed-tissue pattern for inside the envelope flap: heads strewn edge to edge
function strewn(F, T, mat, { seed, tone, w, h, view }) {
  const k = kit(F, T, mat), B = blooms(F, tone), r = F.rng(seed), vw = (view * w) / h, done = [], all = [...B.big, ...B.mid, ...B.small];
  for (let i = 0; i < 900; i++) { const s = 0.2 + r() * r() * 0.55, x = (r() - 0.5) * vw, y = (r() - 0.5) * view; if (done.some((d) => Math.hypot(d.x - x, d.y - y) < (d.s + s) * 1.08)) continue; done.push({ x, y, s }); k.put(all[Math.floor(r() * all.length)], x, y, 0, s, [(r() - 0.5) * 0.3, (r() - 0.5) * 0.3, 1], r() * 6); k.lay(k.greens[Math.floor(r() * 6)], x, y, -0.8, 0.42, r() * 6.28); }
  return { scene: k.scene, w, h, view };
}
const single = (make, face = [0.16, 0.4, 1], w = 420) => (F, T, mat) => { const k = kit(F, T, mat); k.put(make(F), 0, 0, 0, 1, face, 0.4); return { scene: k.scene, w, h: w, view: 2.5 }; };
const loose = (col, seed) => (F, T, mat) => { const k = kit(F, T, mat); k.put(F.petal({ L: 1, W: 0.42, k: 1.7, e: 0.5, tilt: 1.2, bend: 0.35, curl: 0.5, cup: 0.6, ruffle: 0.05, notch: 0.05, seed, colors: PAL[col], nu: 30, nv: 24 }).translate(0, 0, -0.45), 0, 0, 0, 1, [0.35, 0.4, 1], seed); return { scene: k.scene, w: 120, h: 120, view: 1.35 }; };

// a heart cut from stacked sheets of paper, sealed with a rose
function heart(F, T, mat) {
  const k = kit(F, T, mat), g = new T.Group(), o = new T.Shape(); g.rotation.set(-0.16, 0.2, 0); k.scene.add(g);
  o.moveTo(0, -1.02); o.bezierCurveTo(-0.5, -0.62, -1.18, -0.16, -1.18, 0.42); o.bezierCurveTo(-1.18, 0.86, -0.86, 1.08, -0.56, 1.08); o.bezierCurveTo(-0.3, 1.08, -0.1, 0.94, 0, 0.74); o.bezierCurveTo(0.1, 0.94, 0.3, 1.08, 0.56, 1.08); o.bezierCurveTo(0.86, 1.08, 1.18, 0.86, 1.18, 0.42); o.bezierCurveTo(1.18, -0.16, 0.5, -0.62, 0, -1.02);
  (BLUE ? ["#5b76a3", "#93aaca", "#c4d2e5", "#e8eef6"] : ["#b0697d", "#cf98a2", "#e7c6c6", "#f7e6e0"]).forEach((c, i) => {
    const geo = new T.ExtrudeGeometry(o, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 3, curveSegments: 48 }), n = geo.attributes.position.count, col = new T.Color(c), a = new Float32Array(n * 3); for (let j = 0; j < n; j++) col.toArray(a, j * 3); geo.setAttribute("color", new T.BufferAttribute(a, 3));
    const m = new T.Mesh(geo, mat), q = 1 - i * 0.12; m.castShadow = m.receiveShadow = true; m.scale.set(q, q, 1); m.position.set(0, i * 0.014, i * 0.13); g.add(m);
  });
  k.put(F.rose({ seed: 3, colors: PAL.blush }), -0.06, 0.12, 0.62, 0.4, [-0.1, 0.25, 1], 0.4);
  return { scene: k.scene, w: 520, h: 520, view: 2.75 };
}
// the garland round that heart: two branches from the tip to the notch, through
// the spots where the site opens its flowers (WREATH in src/js/hearts.js)
function heartVine(F, T, mat) {
  const k = kit(F, T, mat), r = F.rng(12), view = 6, N = 46;
  const P = [[0, 17.6], [4.9, 10.4], [11.3, 4.2], [15.4, -2.5], [15.6, -7.4], [12.6, -11.2], [8.2, -12.4], [3.8, -11], [0.5, -7.2]];
  for (const side of [1, -1]) {
    const branch = new T.CatmullRomCurve3(P.map(([x, y]) => k.V(side * x * 0.0255 * view, (0.04 - y * 0.0265) * view, side * 0.02)), false, "centripetal");
    k.scene.add(shadow(new T.Mesh(F.tube(branch.getPoints(40), 0.016, "#8aa777"), mat)));
    const leaf = (s, size, lean, z, seed, colors) => { const at = branch.getPointAt(s), d = branch.getTangentAt(s); k.lay(F.leaf({ L: 0.36 * size, W: 0.095 * size, tilt: 0.25 + r() * 0.2, bend: 0.4 + r() * 0.3, fold: 0.3, seed, colors, nu: 16, nv: 10 }), at.x, at.y, z, 1, Math.atan2(-d.x, d.y) + lean); };
    for (let i = 0; i < N; i++) { const s = (i + 0.4) / N; leaf(s, (0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, s * 1.15))) * (0.88 + r() * 0.24), (i % 2 ? 1 : -1) * (0.62 + r() * 0.22), 0.03 + r() * 0.05, i, LEAF[["sage", "deep", "sage", "silver"][Math.floor(r() * 4)]]); }
    leaf(1, 0.84, 0, 0.05, 99, LEAF.sage);
  }
  return { scene: k.scene, w: 900, h: 900, view };
}
// a leaf starts inside its stem, wherever the stem's curve is at that height
const onStem = (T, pts) => { const line = new T.CatmullRomCurve3(pts).getPoints(400); return (y) => line.find((p) => p.y >= y); };
// one long-stemmed flower: a guest's place in the last meadow
const stemmed = (make, seed, s = 1) => (F, T, mat) => {
  const k = kit(F, T, mat), r = F.rng(seed), b = (r() - 0.5) * 0.7, top = 5.15, pts = [k.V(b, -7, 0), k.V(b * 0.4 + 0.12, -0.5, 0), k.V(0, top, 0)], st = new T.Mesh(F.tube(pts, 0.055, "#8aa777"), mat), at = onStem(T, pts); st.castShadow = st.receiveShadow = true; k.scene.add(st);
  [[2.1, 1], [0.7, -1], [-1.1, 1], [-3, -1]].forEach(([y, side], i) => k.lay(F.leaf({ L: 1.25 + i * 0.2, W: 0.24, tilt: 0.3, bend: 0.5, seed: seed + i, colors: LEAF[["sage", "deep", "olive", "sage"][i]], nu: 14, nv: 8 }), at(y).x, y, at(y).z, 1, -side * (0.75 + r() * 0.3)));
  k.put(make(F), 0, top, 0.12, s, [0.14 * (seed % 2 ? 1 : -1), 0.42, 1], seed);
  return { scene: k.scene, w: 300, h: 1300, view: 13 };
};

// one side of a paper butterfly, hinged on its left edge
const wing = ([deep, edge, pale]) => (F, T, mat) => {
  const k = kit(F, T, mat), cut = (z, col, tip, draw) => {
    const o = new T.Shape(); draw(o);
    const geo = new T.ExtrudeGeometry(o, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 40 }), P = geo.attributes.position, a = new Float32Array(P.count * 3), c0 = new T.Color(col), c1 = new T.Color(tip), c = new T.Color();
    for (let i = 0; i < P.count; i++) c.lerpColors(c0, c1, Math.min(1, Math.hypot(P.getX(i), P.getY(i)) / 1.5) ** 1.6).toArray(a, i * 3);
    geo.setAttribute("color", new T.BufferAttribute(a, 3)); const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.position.set(-0.8, 0, z); m.rotation.y = -0.12; k.scene.add(m);
  };
  const hind = (o, q = 1) => { o.moveTo(0, 0.06); o.bezierCurveTo(0.5 * q, 0.1, 1.12 * q, -0.1 * q, 1.02 * q, -0.55 * q); o.bezierCurveTo(0.94 * q, -0.98 * q, 0.5 * q, -1.08 * q, 0.32 * q, -0.8 * q); o.bezierCurveTo(0.18 * q, -0.55 * q, 0.04, -0.3 * q, 0, 0.06); };
  const fore = (o, q = 1) => { o.moveTo(0, 0); o.bezierCurveTo(0.12 * q, 0.5 * q, 0.62 * q, 1.16 * q, 1.32 * q, 1.2 * q); o.bezierCurveTo(1.62 * q, 1.18 * q, 1.5 * q, 0.7 * q, 1.32 * q, 0.38 * q); o.bezierCurveTo(1.12 * q, 0.04 * q, 0.5 * q, -0.12 * q, 0, 0); };
  cut(0, deep, edge, (o) => hind(o)); cut(0.06, edge, pale, (o) => hind(o, 0.72));
  cut(0.14, deep, edge, (o) => fore(o)); cut(0.2, edge, pale, (o) => fore(o, 0.74));
  return { scene: k.scene, w: 240, h: 320, view: 2.6 };
};

export const BLOOM_FRAMES = 28;
export const SHOTS = {
  "corner-a": (F, T, m) => corner(F, T, m, { seed: 11, tone: ["blush", "peach", "rose", "lilac"] }),
  "corner-b": (F, T, m) => corner(F, T, m, { seed: 29, tone: ["rose", "blush", "peach", "sky"], reachX: 6.4, reachY: 7.2 }),
  "corner-c": (F, T, m) => corner(F, T, m, { seed: 47, tone: ["lilac", "blush", "cream", "sky"], reachX: 6.6, reachY: 6, thick: 2.1 }),
  "hang-a": (F, T, m) => hang(F, T, m, { seed: 5, tone: ["blush", "cream", "rose", "lilac"] }),
  // lean: the furthest stems hang down instead of reaching in, for the Bismillah
  // stands between the two bouquets
  "hang-b": (F, T, m) => hang(F, T, m, { seed: 17, lean: 0.35, tone: ["peach", "blush", "rose", "sky"] }),
  "meadow-back": (F, T, m) => meadow(F, T, m, { seed: 37, tone: ["lilac", "blush", "cream", "sky"], n: 290, tall: 4, h: 700, view: 6 }),
  grass: (F, T, m) => grass(F, T, m, { seed: 19, colors: ["sage", "deep", "olive", "sage"] }),
  // the arch you walk through between the countdown and the details
  gate: (F, T, m, o) => garland(F, T, m, { seed: 61, tone: ["blush", "peach", "rose", "lilac"], pts: archPath(3.05, 9.6), thick: (s) => 0.5 + 0.8 * (bump(s, 0.02, 0.13) + bump(s, 0.98, 0.13)) + 0.35 * bump(s, 0.42, 0.12), size: 0.66, tries: 4200, greens: 330, leafy: 0.95, w: 1400, h: 1700, view: 12.6, ...o }),
  // the same arch before its flowers open
  "gate-leaves": (F, T, m) => SHOTS.gate(F, T, m, { ghost: true }),
  "wing-1": wing(["#5f86c9", "#93b4ea", "#eaf1fc"]), "wing-2": wing(BLUE ? ["#8d7fc4", "#b9aee4", "#efecfb"] : ["#c65f80", "#ea93aa", "#fdeceb"]),
  // round the couple's photo (3:4 arch): leaves behind it, flowers in front
  "frame-back": (F, T, m) => garland(F, T, m, { seed: 71, tone: ["blush", "cream", "rose", "sky"], pts: archPath(2.8, 7.7), thick: (s) => 0.5 + 0.5 * bump(s, 0.1, 0.14) + 0.4 * bump(s, 0.62, 0.12), greens: 230, leafy: 0.9, heads: false, w: 1000, h: 1180, view: 12 }),
  "frame-front": (F, T, m) => garland(F, T, m, { seed: 83, tone: ["blush", "peach", "rose", "lilac"], pts: archPath(3.05, 8.1, 3), thick: (s) => 0.98 * bump(s, 0.12, 0.1) + 0.5 * bump(s, 0.93, 0.06) + 0.56 * bump(s, 0.63, 0.075), bare: 0.2, floor: -4.75, size: 0.66, tries: 3600, greens: 70, leafy: 0.62, w: 1000, h: 1180, view: 12 }),
  // the big wedding date stands between these two: an open wreath, its upper
  // arm behind the numerals and its lower arm across their feet
  "day-back": (F, T, m) => garland(F, T, m, { seed: 41, tone: ["blush", "cream", "peach", "lilac"], pts: arcPath(4.5, 4.1, -28, 152), thick: (s) => 0.12 + 0.95 * bump(s, 0.3, 0.17) + 0.35 * bump(s, 0.7, 0.12), size: 0.72, tries: 3000, greens: 170, leafy: 0.85, w: 1400, h: 1400, view: 12.4 }),
  "day-front": (F, T, m) => garland(F, T, m, { seed: 58, tone: ["rose", "peach", "blush", "lilac"], pts: arcPath(4.5, 3.1, 158, 345), thick: (s) => 0.14 + 1.15 * bump(s, 0.3, 0.17) + 0.6 * bump(s, 0.78, 0.13), size: 0.78, tries: 3600, greens: 170, leafy: 0.8, w: 1400, h: 1400, view: 12.4 }),
  // the way to the venue: real Satun as a paper model
  map: satun,
  heart, "heart-vine": heartVine,
  "stem-1": stemmed((F) => F.rose({ seed: 3, colors: PAL.blush }), 1), "stem-2": stemmed((F) => F.cosmos({ seed: 4, colors: PAL.lilac }), 2), "stem-3": stemmed((F) => F.rose({ seed: 14, n: 44, colors: PAL.butter }), 3), "stem-4": stemmed((F) => F.anemone({ seed: 5, colors: PAL.white }), 4), "stem-5": stemmed((F) => F.rose({ seed: 21, n: 54, W: 0.46, colors: PAL.peach }), 5), "stem-6": stemmed((F) => F.cloudbloom({ seed: 7, palette: [PAL.sky, PAL.sky, PAL.white] }), 6, 0.95),
  // climbs the edge of a card: full at the foot, a leafy tendril at the tip
  vine: (F, T, m) => garland(F, T, m, { seed: 95, tone: ["blush", "cream", "peach", "lilac"], pts: Array.from({ length: 30 }, (_, i) => [Math.sin(i * 0.36) * 0.34, -4.6 + i * 0.315]), thick: (s) => 0.62 * (1 - s) ** 1.5 + 0.1 * (1 + Math.sin(s * 26)), bare: 0.17, size: 0.46, tries: 1500, greens: 120, leafy: 0.62, inset: -0.1, w: 420, h: 1180, view: 11 }),
  liner: (F, T, m) => strewn(F, T, m, { seed: 7, tone: ["blush", "lilac", "cream", "sky"], w: 1120, h: 520, view: 5.2 }),
  // the little posy the wax holds down on the envelope (the seal covers the middle, 1 unit in radius)
  sprig: (F, T, m) => {
    const k = kit(F, T, m), D = Math.PI / 180;
    [["sprig", 4, "sage", -0.3, -50, 0.86], ["euca", 1, "silver", 0.2, -73, 1.08], ["fern", 5, "olive", 0.4, -92, 0.8], ["sprig", 3, "deep", -0.3, 131, 0.84], ["euca", 2, "sage", 0.2, 108, 1.02], ["fern", 8, "olive", 0.35, 88, 0.74]]
      .forEach(([kind, seed, col, bend, rot, s], i) => k.lay(k.sprig(kind, seed, col, bend, kind === "fern" ? { n: 14, size: 0.4 } : { size: 0.5 }), 0, 0, -0.3 + i * 0.04, s, rot * D));
    k.lay(F.gyp({ seed: 3, n: 20 }), 0.62, 0.34, 0.1, 0.95, -58 * D); k.lay(F.gyp({ seed: 9, n: 18 }), -0.62, -0.3, 0.1, 0.85, 122 * D);
    k.put(F.rose({ seed: 31, colors: PAL.blush, n: 30, open: 0.62 }), -1.02, -0.5, 0.5, 0.4, [-0.3, -0.12, 1]);
    k.put(F.blossom({ seed: 2, colors: PAL.white }), 0.98, 0.58, 0.5, 0.36, [0.25, 0.25, 1]); k.put(F.rose({ seed: 41, colors: PAL.peach, n: 26, open: 0.42 }), 1.32, 0.2, 0.45, 0.24, [0.5, 0, 1]);
    return { scene: k.scene, w: 720, h: 480, view: 3.5 };
  },
  "one-leaf": (F, T, m) => { const k = kit(F, T, m); k.lay(k.sprig("euca", 1, "sage", 0.3), 0, -1.15, 0, 1.1, 0); return { scene: k.scene, w: 300, h: 300, view: 2.7 }; },
  "one-pink": single((F) => F.rose({ seed: 3, colors: PAL.blush })), "one-lilac": single((F) => F.cosmos({ seed: 4, colors: PAL.lilac })), "one-sky": single((F) => F.cloudbloom({ seed: 7, palette: [PAL.sky, PAL.sky, PAL.white] })), "one-mint": single((F) => F.rose({ seed: 51, n: 54, W: 0.44, colors: PAL.mint })), "one-butter": single((F) => F.rose({ seed: 14, n: 40, colors: PAL.butter })),
  "petal-1": loose("blush", 1), "petal-2": loose("peach", 4), "petal-3": loose("rose", 7),
};
// the countdown flower: one stem, bud → full
export function bloomShot(F, T, mat, f) {
  const k = kit(F, T, mat), o = f / (BLOOM_FRAMES - 1), face = [0.12, 0.95 - o * 0.42, 1], s = 0.92 + o * 0.16, g = LEAF.sage;
  k.put(F.rose({ seed: 3, open: o, colors: PAL.blush, n: 46, nu: 26, nv: 20 }), 0, 1.15, 0, s, face, 0.4);
  k.put(mergeSepals(F, o), 0, 1.13, -0.02, s, face, 0.2);
  const pts = [k.V(0.12, -4, -0.6), k.V(-0.12, -1.4, -0.4), k.V(0, 1.1, -0.1)], at = onStem(T, pts);
  k.scene.add(shadow(new T.Mesh(F.tube(pts, 0.05, "#8fab7d"), mat)));
  for (const [y, rot, sz, sd] of [[-1.5, 1.05, 1.25, 1], [-0.75, -0.95, 1.05, 2]]) k.lay(F.leaf({ L: 1.35, W: 0.34, tilt: 0.1, bend: 0.55, fold: 0.35, seed: sd, colors: sd % 2 ? LEAF.deep : g, nu: 24, nv: 14 }).rotateY(sd % 2 ? 0.5 : -0.5), at(y).x, y, at(y).z, sz, rot);
  return { scene: k.scene, w: 640, h: 860, view: 5 };
}
const shadow = (m) => ((m.castShadow = m.receiveShadow = true), m);
const mergeSepals = (F, o) => F.merge([0, 1, 2, 3, 4].map((i) => F.leaf({ L: 0.62, W: 0.15, tilt: 0.35 + o * 1.35, bend: 0.4 + o * 0.5, r0: 0.16, y0: -0.12, seed: i, colors: LEAF.deep, nu: 12, nv: 8 }).rotateY((i / 5) * 6.283)));

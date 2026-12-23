// A round paper model of Satun: every contour is a sheet of paper, cut from the
// real heights and coast in satun.json (see map-data.mjs), with the two drives
// to the venue. Returns { scene, … , marks } — marks = where the roads and the
// places land in the picture, 0…1, for the drawing on top of it (index.html).
import data from "./satun.json";
import { PAL } from "./shots.js";

const R = 5, CX = 316, CY = 202, REACH = 206, SHEET = 0.1;
// metres at which each new sheet starts, and its colour
const LAND = [[-99, "#e6f2d2"], [28, "#d3e9c4"], [70, "#bfdfba"], [140, "#aed4b4"], [240, "#afd0c6"], [360, "#cbd3ea"], [500, "#dccff0"], [650, "#f3dcef"]];
const SEA = ["#a3cdf0", "#bcdcf5", "#d5eaf9", "#eaf5fb"]; // deep → shore

export function satun(F, T, mat, { az = 0.3, tilt = 0.8, w = 1500, h = 1180, view = 9 } = {}) {
  const { w: W, h: H } = data, raw = new Int16Array(Uint8Array.from(atob(data.heights), (c) => c.charCodeAt(0)).buffer);
  const blur = (src, r) => { // three box passes ≈ gaussian
    let a = Float32Array.from(src);
    for (let p = 0; p < 3; p++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = new Float32Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let k = -r; k <= r; k++) s += a[Math.min(H - 1, Math.max(0, y + dy * k)) * W + Math.min(W - 1, Math.max(0, x + dx * k))]; b[y * W + x] = s / (2 * r + 1); }
      a = b; }
    return a;
  };
  const isLand = Float32Array.from(raw, (v) => +(v > 0)), shore = blur(isLand, 14), hs = blur(raw.map((v) => Math.max(0, v)), 1);
  // one soft-edged mask per sheet: rounds off the noise, keeps the cut crisp
  const masks = [...[0.02, 0.1, 0.24].map((t) => blur(Float32Array.from(shore, (v) => +(v > t)), 2)), blur(isLand, 1), ...LAND.slice(1).map(([m]) => blur(Float32Array.from(hs, (v) => +(v > m)), 1))];
  const colors = [...SEA, ...LAND.map((l) => l[1])].map((c) => new T.Color(c)), DEEP = 0, SHORE = 4;
  const read = (f, x, y) => { x = Math.min(W - 1.001, Math.max(0, x)); y = Math.min(H - 1.001, Math.max(0, y)); const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = j * W + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + W] * (1 - a) + f[k + W + 1] * a) * b; };
  const step = (v) => { const t = Math.min(1, Math.max(0, (v - 0.44) / 0.12)); return t * t * (3 - 2 * t); };
  const level = (x, y) => masks.reduce((s, m) => s + step(read(m, x, y)), 0);
  const toGrid = (X, Z) => [CX + (X / R) * REACH, CY + (Z / R) * REACH], top = (X, Z) => level(...toGrid(X, Z)) * SHEET;
  const place = ([u, v]) => [((u * W - CX) / REACH) * R, ((v * H - CY) / REACH) * R];

  const scene = new T.Scene(), g = new T.Group(); g.rotation.set(tilt, 0, 0); const turn = new T.Group(); turn.rotation.y = az; g.add(turn); scene.add(g); g.position.y = 0.25;
  const paper = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, side: T.DoubleSide });
  // light glowing through the sheets, as in the petals
  paper.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*diffuseColor.rgb*.3;"); };
  const mesh = (geo, m = mat) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; turn.add(o); return o; };
  const tint = (geo, c) => { const k = new T.Color(c), a = new Float32Array(geo.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) k.toArray(a, i); geo.setAttribute("color", new T.BufferAttribute(a, 3)); return geo; };

  // the relief: a square grid pressed into a disc
  const n = 1000, pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), idx = new Uint32Array((n - 1) * (n - 1) * 6);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) {
    const a = (i / (n - 1)) * 2 - 1, b = (j / (n - 1)) * 2 - 1, X = a * Math.sqrt(1 - (b * b) / 2) * R, Z = b * Math.sqrt(1 - (a * a) / 2) * R, L = level(...toGrid(X, Z));
    pos[k] = X; pos[k + 1] = L * SHEET; pos[k + 2] = Z; colors[Math.min(colors.length - 1, Math.round(L))].toArray(col, k);
  }
  for (let j = 0, k = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], k); k += 6; }
  const land = new T.BufferGeometry(); land.setAttribute("position", new T.BufferAttribute(pos, 3)); land.setAttribute("color", new T.BufferAttribute(col, 3)); land.setIndex(new T.BufferAttribute(idx, 1)); mesh(land, paper);
  // its cut edge: the stack of sheets, then two mounting boards
  const sides = ["#fffaf2", "#f8e3dd"].map((c) => new T.Color(c)), rim = 1440, ep = [], ec = [], ei = [], base = -0.16;
  for (let i = 0; i <= rim; i++) { const t = (i / rim) * 2 * Math.PI, X = Math.cos(t) * R, Z = Math.sin(t) * R, y = top(X, Z); for (let s = 0; s <= 12; s++) { const yy = Math.min(y, s * SHEET); ep.push(X, s ? yy : base, Z); sides[s % 2].toArray(ec, ec.length); } if (i) for (let s = 0; s < 12; s++) { const a = (i - 1) * 13 + s, b = i * 13 + s; ei.push(a, b, a + 1, a + 1, b, b + 1); } }
  const edge = new T.BufferGeometry(); edge.setAttribute("position", new T.Float32BufferAttribute(ep, 3)); edge.setAttribute("color", new T.Float32BufferAttribute(ec, 3)); edge.setIndex(ei); mesh(edge, paper);
  for (const [r, y, c] of [[R + 0.1, -0.2, "#fffaf2"], [R + 0.26, -0.3, "#f6d5d6"]]) mesh(tint(new T.CylinderGeometry(r, r, 0.1, 160), c), paper).position.y = y;

  // roads: strips of cream paper laid over the relief
  const inside = ([X, Z], m = 0.12) => Math.hypot(X, Z) < R - m;
  const ribbon = (pts, wd, c, up) => {
    const p = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03)); for (let k = 0; k < m; k++) p.push([a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m]); } p.push(pts.at(-1));
    const v = [], ix = []; p.forEach((q, i) => { const a = p[Math.max(0, i - 2)], b = p[Math.min(p.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * wd, nz = ((b[0] - a[0]) / l) * wd, y = Math.max(top(q[0] + nx, q[1] + nz), top(q[0], q[1]), top(q[0] - nx, q[1] - nz)) + up; v.push(q[0] + nx, y, q[1] + nz, q[0] - nx, y, q[1] - nz); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(v, 3)); geo.setIndex(ix); geo.computeVertexNormals(); mesh(tint(geo, c), paper);
  };
  for (const r of data.roads) { const q = r.map(place).filter((x) => inside(x)); if (q.length > 1) ribbon(q, 0.013, "#fff6e6", 0.012); }
  const soft = (pts) => pts.map((p, i) => { const a = pts.slice(Math.max(0, i - 2), i + 3); return i && i < pts.length - 1 ? [0, 1].map((k) => a.reduce((s, q) => s + q[k], 0) / a.length) : p; });
  const drives = { town: soft(data.fromTown.map(place)), airport: soft(data.fromAirport.map(place)) };
  for (const d of Object.values(drives)) ribbon(d, 0.04, "#fffdf7", 0.02);

  // woods on the hills, a flower field that thickens towards the venue
  const rnd = F.rng(12), venue = place(data.venue), busy = [...drives.town, ...drives.airport], clear = (X, Z, m) => busy.every((q) => Math.hypot(q[0] - X, q[1] - Z) > m);
  const trees = ["#a9cdaa", "#bcdab4", "#cfe5c0", "#b3d3c4"].map((c) => tint(new T.ConeGeometry(0.07, 0.2, 9), c));
  for (let i = 0; i < 2600; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * (R - 0.15), X = Math.cos(a) * q, Z = Math.sin(a) * q, L = Math.round(level(...toGrid(X, Z))); if (read(masks[SHORE - 1], ...toGrid(X, Z)) < 0.6 || L < SHORE + 1 || L > SHORE + 5 || rnd() > (L - SHORE) * 0.2 || !clear(X, Z, 0.13)) continue; const t = mesh(trees[Math.floor(rnd() * 4)]), s = 0.7 + rnd() * 0.7; t.scale.setScalar(s); t.position.set(X, top(X, Z) + 0.08 * s, Z); }
  const heads = [F.blossom({ seed: 2, colors: PAL.blush }), F.blossom({ seed: 6, colors: PAL.white }), F.blossom({ seed: 12, colors: PAL.lilac }), F.cosmos({ seed: 9, colors: PAL.rose }), F.cosmos({ seed: 23, colors: PAL.butter }), F.rose({ seed: 41, colors: PAL.peach, n: 22, open: 0.5 })];
  const up = new T.Vector3(0, 1, 0), done = [];
  for (let i = 0; i < 2600; i++) {
    const a = rnd() * 6.283, close = i < 1500, q = close ? Math.pow(rnd(), 0.7) * 1.25 : Math.sqrt(rnd()) * (R - 0.2), X = (close ? venue[0] : 0) + Math.cos(a) * q, Z = (close ? venue[1] : 0) + Math.sin(a) * q, L = level(...toGrid(X, Z));
    if (L < SHORE - 0.05 || L > SHORE + 1.5 || !inside([X, Z], 0.2) || !clear(X, Z, 0.1) || Math.hypot(X - venue[0], Z - venue[1]) < 0.3) continue;
    if (!close && i > 1900) break;
    const s = (close ? 0.17 - q * 0.075 : 0.065) * (0.7 + rnd() * 0.6); if (done.some((d) => Math.hypot(d[0] - X, d[1] - Z) < (d[2] + s) * 0.9)) continue; done.push([X, Z, s]);
    const f = mesh(heads[Math.floor(rnd() * 6)]); f.scale.setScalar(s); f.quaternion.setFromUnitVectors(up, new T.Vector3((rnd() - 0.5) * 0.6, 1, 0.35 + rnd() * 0.5).normalize()); f.position.set(X, top(X, Z) + 0.03, Z);
  }
  // small houses: Satun town, Hat Yai
  const wall = new T.BoxGeometry(0.17, 0.17, 0.16), roof = new T.ConeGeometry(0.155, 0.13, 4).rotateY(Math.PI / 4);
  const homes = (at, m, seed) => { const q = F.rng(seed), put = []; for (let i = 0; i < 300 && put.length < m; i++) { const X = at[0] + (q() - 0.5) * 0.95, Z = at[1] + (q() - 0.5) * 0.7; if (!clear(X, Z, 0.13) || !inside([X, Z], 0.2) || level(...toGrid(X, Z)) < SHORE - 0.05 || put.some((d) => Math.hypot(d[0] - X, d[1] - Z) < 0.25)) continue; put.push([X, Z]); const y = top(X, Z), b = mesh(tint(wall.clone(), "#fffaf0"), paper), c = mesh(tint(roof.clone(), ["#f3a9ad", "#f7c3a8", "#d9b4e6"][i % 3]), paper); b.position.set(X, y + 0.085, Z); c.position.set(X, y + 0.235, Z); } };
  homes(place(data.town), 13, 3); homes(place(data.airport), 11, 8);
  // paper boats (glowing a little: they must read as white on the water)
  const sail = paper.clone(); sail.emissive.set("#8a8088");
  const hull = (() => { const s = new T.BufferGeometry(), v = [[-0.2, 0.09, 0], [-0.1, 0, 0.05], [0.1, 0, 0.05], [0.2, 0.09, 0], [-0.1, 0, -0.05], [0.1, 0, -0.05], [-0.07, 0.03, 0], [0.07, 0.03, 0], [0, 0.2, 0]]; s.setAttribute("position", new T.Float32BufferAttribute([0, 1, 2, 0, 2, 3, 0, 4, 5, 0, 5, 3, 6, 7, 8].flatMap((i) => v[i]), 3)); s.computeVertexNormals(); return s; })();
  for (const [X, Z, r, s] of [[-2.75, 3.0, 0.35, 2], [-1.35, 4.0, -0.3, 1.5], [-3.95, 1.75, 0.2, 1.3]]) { const b = mesh(tint(hull.clone(), "#ffffff"), sail); b.scale.setScalar(s); b.rotation.y = r - az; b.position.set(X, top(X, Z) + 0.01, Z); }

  scene.updateMatrixWorld(true);
  const vw = (view * w) / h, see = ([X, Z]) => { const p = turn.localToWorld(new T.Vector3(X, top(X, Z) + 0.02, Z)); return [+(p.x / vw + 0.5).toFixed(4), +(0.5 - p.y / view).toFixed(4)]; };
  const marks = { venue: see(venue), town: see(place(data.town)), airport: see(place(data.airport)), fromTown: drives.town.map(see), fromAirport: drives.airport.map(see) };
  return { scene, w, h, view, marks };
}

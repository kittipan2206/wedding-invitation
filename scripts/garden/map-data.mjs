// Real Satun → scripts/garden/satun.json (heights, coast, the two drives in).
//   node scripts/garden/map-data.mjs <raw dir>
// raw dir: osm.json (Overpass: main roads of the area, © OpenStreetMap, ODbL)
// and dem/{x}_{y}.png (AWS Terrain Tiles, terrarium, zoom 11). The routes are
// worked out here, so the venue's position is never sent to a service.
import { readFileSync, writeFileSync } from "fs";
import sharp from "sharp";
const raw = process.argv[2], Z = 11, W = 99.66, E = 100.52, N = 7.08, SO = 6.47, GW = 560;
const VENUE = [99.930247, 6.857271], TOWN = [100.0674, 6.6238], AIRPORT = [100.393, 6.9332];
const n = 2 ** Z * 256, px = (lon) => ((lon + 180) / 360) * n, py = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
// 0…1 across, 0…1 down (north → south)
const uv = ([lon, lat]) => [(px(lon) - px(W)) / (px(E) - px(W)), (py(lat) - py(N)) / (py(SO) - py(N))];
const GH = Math.round((GW * (py(SO) - py(N))) / (px(E) - px(W)));

const tiles = {};
const height = async (x, y) => {
  const k = `${Math.floor(x / 256)}_${Math.floor(y / 256)}`;
  tiles[k] ??= await sharp(`${raw}/dem/${k}.png`).removeAlpha().raw().toBuffer();
  const i = (Math.floor(y % 256) * 256 + Math.floor(x % 256)) * 3, t = tiles[k];
  return t[i] * 256 + t[i + 1] + t[i + 2] / 256 - 32768;
};
const h = new Float32Array(GW * GH);
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
  let s = 0; // average a small block: the tiles are finer than the grid
  for (let a = 0; a < 9; a++) s += await height(px(W) + ((i + (a % 3) / 3) / GW) * (px(E) - px(W)), py(N) + ((j + Math.floor(a / 3) / 3) / GH) * (py(SO) - py(N)));
  h[j * GW + i] = s / 9;
}

const osm = JSON.parse(readFileSync(`${raw}/osm.json`)).elements, KMH = { motorway: 100, trunk: 90, primary: 80, secondary: 65, tertiary: 50 };
const key = (p) => p.lon.toFixed(6) + "," + p.lat.toFixed(6), G = new Map(), at = new Map();
const km = (a, b) => Math.hypot((a.lon - b.lon) * 110.5, (a.lat - b.lat) * 110.6);
const link = (a, b, t) => { const k = key(a); if (!G.has(k)) (G.set(k, []), at.set(k, a)); G.get(k).push([key(b), t]); };
for (const w of osm) { const v = KMH[w.tags?.highway?.replace("_link", "")]; if (v) for (let i = 1; i < w.geometry.length; i++) { const a = w.geometry[i - 1], b = w.geometry[i], t = km(a, b) / v; link(a, b, t); link(b, a, t); } }
const near = ([lon, lat]) => [...at].reduce((m, [k, p]) => { const d = km(p, { lon, lat }); return d < m[1] ? [k, d] : m; }, ["", 1e9]);
// Dijkstra from the venue; buckets of 0.001 h are plenty for a drawing
const [home] = near(VENUE), cost = new Map([[home, 0]]), prev = new Map(), q = [[home]];
for (let b = 0; b < q.length; b++) for (const k of q[b] || []) { if (Math.floor(cost.get(k) * 1000) < b) continue; for (const [m, t] of G.get(k)) { const c = cost.get(k) + t; if (c < (cost.get(m) ?? 1e9)) { cost.set(m, c); prev.set(m, k); (q[Math.max(b, Math.floor(c * 1000))] ??= []).push(m); } } }
const route = (from) => { let [k, off] = near(from), out = [], d = 0; while (k) { const p = at.get(k); if (out.length) d += km(out.at(-1), p); out.push(p); k = prev.get(k); } console.log("route", d.toFixed(0), "km, off road", off.toFixed(2), "km, points", out.length); return out.map((p) => uv([p.lon, p.lat])).concat([uv(VENUE)]); };
const thin = (pts, gap) => pts.filter(((l) => (p, i) => { if (i && i < pts.length - 1 && Math.hypot(p[0] - l[0], p[1] - l[1]) < gap) return false; l = p; return true; })(pts[0]));
const round = (pts) => pts.map((p) => p.map((v) => +v.toFixed(4)));
const roads = osm.filter((w) => /^(trunk|primary|secondary)$/.test(w.tags?.highway)).map((w) => round(thin(w.geometry.map((p) => uv([p.lon, p.lat])), 0.004))).filter((r) => r.some(([x, y]) => x > 0 && x < 1 && y > 0 && y < 1));
const places = osm.filter((e) => e.type === "node").map((e) => [e.tags["name"], ...uv([e.lon, e.lat])]); console.log(places.map((p) => p[0]).join(" "));
const u = Int16Array.from(h, Math.round);
writeFileSync("scripts/garden/satun.json", JSON.stringify({ w: GW, h: GH, heights: Buffer.from(u.buffer).toString("base64"), venue: round([uv(VENUE)])[0], town: round([uv(TOWN)])[0], airport: round([uv(AIRPORT)])[0], fromTown: round(thin(route(TOWN), 0.003)), fromAirport: round(thin(route(AIRPORT), 0.003)), roads }));
console.log(GW, GH, "min/max", u.reduce((a, b) => Math.min(a, b)), u.reduce((a, b) => Math.max(a, b)), "roads", roads.length);
// a quick look
const im = Buffer.alloc(GW * GH * 3); u.forEach((v, i) => { const s = v <= 0; im[i * 3] = s ? 120 : 190 - v / 6; im[i * 3 + 1] = s ? 170 : 215 - v / 8; im[i * 3 + 2] = s ? 220 : 170 - v / 8; });
if (process.argv[3]) { const line = (pts, c) => `<polyline points="${pts.map(([x, y]) => x * GW + "," + y * GH).join(" ")}" fill="none" stroke="${c}"/>`, d = JSON.parse(readFileSync("scripts/garden/satun.json"));
  await sharp(im, { raw: { width: GW, height: GH, channels: 3 } }).composite([{ input: Buffer.from(`<svg width="${GW}" height="${GH}">${d.roads.map((r) => line(r, "#fff")).join("")}${line(d.fromTown, "#c02")}${line(d.fromAirport, "#80c")}<circle cx="${d.venue[0] * GW}" cy="${d.venue[1] * GH}" r="5" fill="red"/></svg>`) }]).resize(1120).png().toFile(process.argv[3]); }

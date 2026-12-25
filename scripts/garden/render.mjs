// npm run garden [name…] — photograph the flowers into public/garden (needs `vite --port 5199`)
// The groom's blue garden (only the pictures that differ: BLUE in src/js/home.js):
// PAL=blue node scripts/garden/render.mjs public/garden/blue corner-a corner-b corner-c hang-a hang-b meadow-back gate frame-front day-back day-front vine liner heart wing-2 petal-1 petal-2 petal-3 bloom
// then node scripts/garden/phone.mjs blue
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "fs";
import sharp from "sharp";
const [out, ...want] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage();
p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("console", (m) => /error|warn/.test(m.type()) && console.log(m.text().slice(0, 300)));
await p.goto((process.env.GARDEN_URL || "http://localhost:5199") + "/scripts/garden/studio.html" + (process.env.PAL ? `?pal=${process.env.PAL}` : "")); await p.waitForFunction("window.ready", null, { timeout: 20000 });
const frames = await p.evaluate("[...Array(BLOOM_FRAMES).keys()]");
const marks = {};
for (const n of want.length ? want.filter((n) => n !== "near").flatMap((n) => (n === "bloom" ? frames : n)) : [...(await p.evaluate("SHOTS")), ...frames]) { const t = Date.now(), png = Buffer.from(await p.evaluate((n) => shoot(n), n), "base64"); marks[n] = await p.evaluate("MARKS"); if (process.env.PNG) writeFileSync(`${out}/${n}.png`, png); const i = await (n === "liner" ? sharp(png).flatten({ background: process.env.PAL === "blue" ? "#dce8f5" : "#efe2f1" }) : sharp(png)).resize(typeof n === "number" ? 420 : null).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(`${out}/${typeof n === "number" ? "bloom-" + String(n).padStart(2, "0") : n}.webp`); console.log(n, i.width + "x" + i.height, Math.round(i.size / 1024) + "KB", Date.now() - t + "ms"); }
// flowers the site opens one by one (src/js/flower-heads.json)
if (marks.gate && marks["frame-front"]) writeFileSync("src/js/flower-heads.json", JSON.stringify({ gate: marks.gate, frame: marks["frame-front"] }));
if (want.includes("map")) console.log("marks for index.html:", JSON.stringify(marks.map));
await b.close();
// shallow depth of field: blooms so close to the lens they are out of focus
// (blurred here once; a live CSS blur would cost every phone a repaint)
if (!want.length || want.includes("near")) for (const n of ["pink", "lilac", "butter"]) await sharp(`${out}/one-${n}.webp`).resize(260).extend({ top: 70, bottom: 70, left: 70, right: 70, background: { r: 0, g: 0, b: 0, alpha: 0 } }).blur(13).webp({ quality: 70, alphaQuality: 80 }).toFile(`${out}/near-${n}.webp`);

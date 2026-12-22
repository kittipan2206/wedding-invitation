// npm run garden [name…] — photograph the flowers into public/garden (needs `vite --port 5199`)
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "fs";
import sharp from "sharp";
const [out, ...want] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage();
p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("console", (m) => /error|warn/.test(m.type()) && console.log(m.text().slice(0, 300)));
await p.goto((process.env.GARDEN_URL || "http://localhost:5199") + "/scripts/garden/studio.html"); await p.waitForFunction("window.ready", null, { timeout: 20000 });
const frames = await p.evaluate("[...Array(BLOOM_FRAMES).keys()]");
for (const n of want.length ? want.flatMap((n) => (n === "bloom" ? frames : n)) : [...(await p.evaluate("SHOTS")), ...frames]) { const t = Date.now(), png = Buffer.from(await p.evaluate((n) => shoot(n), n), "base64"); if (process.env.PNG) writeFileSync(`${out}/${n}.png`, png); const i = await (n === "liner" ? sharp(png).flatten({ background: "#efe2f1" }) : sharp(png)).resize(typeof n === "number" ? 420 : null).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(`${out}/${typeof n === "number" ? "bloom-" + String(n).padStart(2, "0") : n}.webp`); console.log(n, i.width + "x" + i.height, Math.round(i.size / 1024) + "KB", Date.now() - t + "ms"); }
await b.close();

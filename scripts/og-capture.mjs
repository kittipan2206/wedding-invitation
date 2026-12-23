// Renders the link-preview pictures (what LINE, Facebook, Messenger … show for
// a shared link) from the site's own lettering and paper flowers.
//   npm run dev -- --port 5199   (in another shell)
//   npm run og:capture
// public/og-cover.jpg  the invitation, for anyone
// og/cover-to.jpg      the same with room at the top: api/og-image.js writes
//                      "ถึง คุณ…" there
// public/og-album.jpg  the gallery, and every link after the wedding day
// Bump the "garden-N" tag in api/og.js afterwards so crawlers refetch.
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { CONFIG_DEFAULTS, nameLockup } from "../src/js/config.js";

const BASE = process.argv[2] || "http://localhost:5199";
const INVITE = "ขอเรียนเชิญร่วมงานแต่งงาน";
const SHOTS = [
  { file: "public/og-cover.jpg", line: INVITE, top: 16 },
  { file: "og/cover-to.jpg", line: INVITE, top: 92, size: 152 },
  { file: "public/og-album.jpg", line: "ช่วงเวลาพิเศษของเรา", top: 16 },
];

const html = ({ line, top, size = 184 }) => `<!doctype html><html lang="th"><head><base href="${BASE}/">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Charmonman:wght@700&family=Cormorant+Garamond:ital,wght@1,400&family=Trirong:wght@400;500&display=block">
<link rel="stylesheet" href="/src/styles/components/garden.css">
<style>
  * { margin: 0; box-sizing: border-box; animation: none !important; }
  body { width: 1200px; height: 630px; overflow: hidden; position: relative; background: radial-gradient(ellipse 620px 420px at 50% 46%, #fffdf8 30%, #fdeee6 100%); text-align: center; }
  .f { position: absolute; max-width: none; }
  .name-lockup { --s: ${size}px; position: absolute; left: 50%; top: ${top}px; translate: -50% 0; }
  p { position: absolute; left: 0; right: 0; bottom: 62px; font: 500 52px "Trirong", serif; color: #4a3a48; }
</style></head><body>
<img class="f" src="/garden/hang-a.webp" style="width:430px;left:-70px;top:-46px"><img class="f" src="/garden/hang-b.webp" style="width:430px;right:-70px;top:-46px;transform:scaleX(-1)">
<img class="f" src="/garden/corner-a.webp" style="width:600px;left:-96px;bottom:-60px"><img class="f" src="/garden/corner-b.webp" style="width:600px;right:-96px;bottom:-60px;transform:scaleX(-1)">
<div class="name-lockup">${nameLockup(CONFIG_DEFAULTS)}</div><p>${line}</p></body></html>`;

const browser = await chromium.launch();
await Promise.all(
  SHOTS.map(async (shot) => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
    await page.goto(`${BASE}/robots.txt`);
    await page.setContent(html(shot), { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const { size } = await sharp(await page.screenshot())
      .resize(1200, 630, { kernel: "lanczos3" })
      .jpeg({ quality: 88, chromaSubsampling: "4:4:4" })
      .toFile(shot.file);
    console.log("wrote", shot.file, `${Math.round(size / 1024)} KB`);
  }),
);
await browser.close();

// npm run cards [theme…] — photograph the picture cards into public/cards and
// write where their live words stand to src/js/card-layout.json
// (needs `vite --port 5199`). Run it again after changing scripts/card, the
// flowers, or anything on the cards that is not in the admin page.
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "fs";
import sharp from "sharp";
import { CONFIG_DEFAULTS } from "../../src/js/config.js";

const URL = `${process.env.GARDEN_URL || "http://localhost:5199"}/scripts/card/cards.html`;
const OUT = "public/cards", LAYOUT = "src/js/card-layout.json";
const layout = JSON.parse(readFileSync(LAYOUT, "utf8"));
const want = process.argv.slice(2);
const browser = await chromium.launch();

async function studio(query, scale) {
  const page = await browser.newPage({ viewport: { width: 3400, height: 1560 }, deviceScaleFactor: scale });
  page.on("pageerror", (e) => console.log("ERR", e.message));
  await page.goto(URL + query);
  await page.waitForFunction("window.ready", null, { timeout: 60000 });
  return page;
}
const save = async (picture, file, options) => {
  const { width, height, size } = await picture.webp({ effort: 6, ...options }).toFile(`${OUT}/${file}.webp`);
  console.log(file, `${width}x${height}`, `${Math.round(size / 1024)}KB`);
};

// the ten straight figures of Cormorant and the dot, which a canvas cannot ask for
async function digits() {
  const page = await studio("", 1);
  const em = 600, height = 650; // sharp at the size of the largest date
  const cells = await page.evaluate(([em, height]) => {
    document.body.innerHTML = `<p style="position:absolute;left:0;top:0;height:${height}px;white-space:nowrap;color:#000;font:400 ${em}px/1 'Cormorant Garamond';font-variant-numeric:lining-nums">${[..."0123456789."].map((d) => `<span style="display:inline-block;margin-right:20px">${d}</span>`).join("")}</p>`;
    document.body.style.background = document.documentElement.style.background = "transparent";
    return Object.fromEntries([...document.querySelectorAll("span")].map((s) => { const b = s.getBoundingClientRect(); return [s.textContent, { x: Math.round(b.x), w: Math.round(b.width) }]; }));
  }, [em, height]);
  // the baseline, by the same probe as the words
  const base = await page.evaluate(() => { const s = document.createElement("span"); s.style.cssText = "display:inline-block;width:0;height:0"; document.querySelector("p").prepend(s); return Math.round(s.getBoundingClientRect().bottom); });
  const width = Math.max(...Object.values(cells).map((c) => c.x + c.w)) + 20;
  layout.digits = { em, top: base, height, cells };
  await save(sharp(await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width, height } })), "digits", { lossless: true });
  await page.close();
}

async function cards(variant) {
  const page = await studio(variant === "to" ? "?to" : "", 1.5);
  const ids = await page.evaluate("[...document.querySelectorAll('.card')].map((c) => c.id)");
  for (const id of ids.filter((id) => !want.length || want.includes(id))) {
    const card = page.locator(`#${id}`);
    layout[id] = { ...layout[id], [variant]: await page.evaluate((id) => layoutOf(id), id) };
    if (variant === "plain") await save(sharp(await card.screenshot()).resize(240), `${id}-s`, { quality: 82 });
    if (process.env.PNG) await card.screenshot({ path: `${process.env.PNG}/${id}-${variant}.png` });
    await page.evaluate(() => document.body.classList.add("bare"));
    await save(sharp(await card.screenshot()), id + (variant === "to" ? "-to" : ""), { quality: 86, smartSubsample: true });
    await page.evaluate(() => document.body.classList.remove("bare"));
  }
}

if (!want.length) await digits();
await Promise.all([cards("plain"), cards("to")]);
await browser.close();
layout.date = CONFIG_DEFAULTS.event_date_iso; // on the cards that have it in the picture
writeFileSync(LAYOUT, `${JSON.stringify(layout)}\n`);

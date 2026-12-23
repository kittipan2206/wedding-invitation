// Link-preview image addressed to one guest: the garden cover
// (og/cover-to.jpg, drawn by scripts/og-capture.mjs with room at the top) +
// "ถึง คุณNAME" handwritten in Charm, same ink as on the envelope. Any name
// works — no guest list.
import path from "path";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import { INK_PEN, salutation } from "../src/js/letter.js";

// Where the name goes in the 1200×630 cover: between the hanging flowers
const LINE = { x: 600, y: 82, size: 58, maxW: 560 };

const DIR = path.join(process.cwd(), "og");
const FONT = { fontFiles: [path.join(DIR, "Charm-Regular.ttf")], loadSystemFonts: false, defaultFontFamily: "Charm" };

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const [r, g, b, a] = INK_PEN.match(/[\d.]+/g);
const draw = (t, size) =>
  new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><text x="${LINE.x}" y="${LINE.y}" text-anchor="middle" font-family="Charm" font-size="${size}" fill="rgb(${r},${g},${b})" fill-opacity="${a}">${esc(t)}</text></svg>`,
    { font: FONT },
  );

export async function renderAddressed(line) {
  // shrink long names to fit the line (resvg shapes Thai marks correctly)
  const w = draw(line, LINE.size).getBBox()?.width ?? 0;
  const size = w > LINE.maxW ? (LINE.size * LINE.maxW) / w : LINE.size;
  return sharp(path.join(DIR, "cover-to.jpg"))
    .composite([{ input: draw(line, size).render().asPng() }])
    // some chat apps skip preview images over ~600 KB; a PNG of flowers is
    .jpeg({ quality: 86, chromaSubsampling: "4:4:4" })
    .toBuffer();
}

export default async function handler(req, res) {
  const line = salutation(req.query?.to);
  if (!line) {
    res.setHeader("Cache-Control", "public, s-maxage=86400");
    return res.redirect(302, "/og-cover.jpg");
  }
  const jpg = await renderAddressed(line);
  res.setHeader("Content-Type", "image/jpeg");
  // the URL carries the name + a ?v= of the shared details — safe forever
  res.setHeader("Cache-Control", "public, max-age=31536000, s-maxage=31536000, immutable");
  res.status(200).send(jpg);
}

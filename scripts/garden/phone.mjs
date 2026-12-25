// Phone-sized copies of the big garden pictures (public/garden/m/), as wide as a
// 3x phone shows them. index.html offers both through srcset.
// Run after render.mjs: node scripts/garden/phone.mjs [blue]
import { existsSync, mkdirSync } from "fs";
import sharp from "sharp";

const dir = new URL(`../../public/garden/${process.argv[2] ? process.argv[2] + "/" : ""}`, import.meta.url).pathname;
mkdirSync(dir + "m", { recursive: true });
const WIDTH = { "hang-a": 700, "hang-b": 700, "corner-a": 900, "corner-b": 900, "corner-c": 700, "meadow-back": 1320, grass: 1320, "frame-back": 720, "frame-front": 720 };
for (const [name, width] of Object.entries(WIDTH)) {
  if (!existsSync(`${dir}${name}.webp`)) continue; // same in both gardens
  const i = await sharp(`${dir}${name}.webp`).resize(width).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(`${dir}m/${name}.webp`);
  console.log(name, `${i.width}x${i.height}`, Math.round(i.size / 1024) + "KB");
}

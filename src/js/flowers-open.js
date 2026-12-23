import gsap from "gsap";
import HEADS from "./flower-heads.json"; // written by scripts/garden/render.mjs

// Opens a photographed garland flower by flower. Every flower is cut out of the
// finished picture and grows in its own place, feet of the arch first; the last
// step fades to the untouched picture, so an open garland is exactly the photo.
// Returns open(p) → canvas, p from 0 (leaves only, or nothing) to 1.
export function headProgress(p, up) {
  return gsap.utils.clamp(0, 1, (p / 0.9 - up * 0.72) / 0.28);
}

export function opener(pic, name, { leaves = null, width = pic.naturalWidth || pic.width } = {}) {
  const k = width / (pic.naturalWidth || pic.width);
  const W = width;
  const H = Math.round((pic.naturalHeight || pic.height) * k);
  const canvas = (w, h) => {
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    return [c, c.getContext("2d")];
  };

  // all the cut-out flowers on one sheet, in shelves
  const flowers = HEADS[name].map(([x, y, r, up]) => ({ x: (x / 1000) * W, y: (y / 1000) * H, r: (r / 1000) * H * 1.08, up: up / 1000 }));
  let sx = 0, sy = 0, shelf = 0;
  [...flowers].sort((a, b) => b.r - a.r).forEach((f) => {
    const d = Math.ceil(f.r * 2);
    if (sx + d > 2048) (sx = 0), (sy += shelf), (shelf = 0);
    Object.assign(f, { d, sx, sy });
    sx += d;
    shelf = Math.max(shelf, d);
  });
  const [sheet, onSheet] = canvas(2048, sy + shelf);
  flowers.forEach(({ x, y, r, d, sx, sy }) => {
    const [one, c] = canvas(d, d);
    c.drawImage(pic, r - x, r - y, W, H);
    const edge = c.createRadialGradient(r, r, r * 0.86, r, r, r);
    edge.addColorStop(0, "#000");
    edge.addColorStop(1, "transparent");
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = edge;
    c.fillRect(0, 0, d, d);
    onSheet.drawImage(one, sx, sy);
  });

  const [out, ctx] = canvas(W, H);
  const pop = gsap.parseEase("back.out(1.6)");
  return (p) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    if (leaves) ctx.drawImage(leaves, 0, 0, W, H);
    flowers.forEach((f) => {
      const t = headProgress(p, f.up);
      if (!t) return;
      const s = pop(t), a = (t - 1) * 1.1; // turns a little as it opens
      ctx.setTransform(Math.cos(a) * s, Math.sin(a) * s, -Math.sin(a) * s, Math.cos(a) * s, f.x, f.y);
      ctx.drawImage(sheet, f.sx, f.sy, f.d, f.d, -f.r, -f.r, f.d, f.d);
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = gsap.utils.clamp(0, 1, (p - 0.88) / 0.12);
    if (ctx.globalAlpha) ctx.drawImage(pic, 0, 0, W, H);
    return out;
  };
}

import { describe, it, expect } from "vitest";
import { cover, largest, openness } from "../../src/js/album.js";
import { withMomentFirst } from "../../src/js/gallery.js";

describe("openness — the couple's photo over the scene", () => {
  it("starts and ends as a polaroid, and fills the screen in between", () => {
    expect(openness(0)).toBe(0);
    expect(openness(0.5)).toBe(1);
    expect(openness(1)).toBe(0);
  });
});

describe("largest — how far the photo opens", () => {
  const portrait = 3 / 4;

  it("reaches every edge of a phone", () => {
    const { w, h } = largest({ w: 402, h: 874 }, portrait);
    expect(w).toBeGreaterThanOrEqual(402);
    expect(h).toBeGreaterThanOrEqual(874);
  });

  it("stays a whole print when a wide screen would cut most of it away", () => {
    const { w, h, print } = largest({ w: 1440, h: 900 }, portrait);
    expect(print).toBe(true);
    expect(h).toBeLessThan(900);
    expect(w / h).toBeCloseTo(portrait);
  });

  it("fills a wide screen with a wide photo", () => {
    expect(largest({ w: 1440, h: 900 }, 3 / 2).w).toBeGreaterThanOrEqual(1440);
  });
});

describe("cover", () => {
  it("leaves no gap, and keeps the side the photo is focused on", () => {
    const c = cover({ w: 402, h: 874 }, 3 / 4, [0.05, 0.5], 1.07);
    expect(c.x).toBeLessThanOrEqual(0);
    expect(c.x + c.w).toBeGreaterThanOrEqual(402);
    expect(c.y).toBeLessThanOrEqual(0);
    expect(c.y + c.h).toBeGreaterThanOrEqual(874);
    expect(-c.x).toBeLessThan((c.w - 402) / 2); // nearer the left
  });
});

describe("withMomentFirst — which photo opens", () => {
  const photos = ["a", "b", "c"].map((n) => ({ url: `https://photos.test/${n}.jpg` }));

  it("puts the sheet's choice first without losing or repeating a photo", () => {
    const out = withMomentFirst({ moment_photo_url: photos[2].url }, photos);
    expect(out.map((p) => p.url)).toEqual([photos[2].url, photos[0].url, photos[1].url]);
  });

  it("adds the sheet's choice when it is not in the album", () => {
    const out = withMomentFirst({ moment_photo_url: "https://photos.test/z.jpg" }, photos);
    expect(out).toHaveLength(4);
    expect(out[0].url).toBe("https://photos.test/z.jpg");
  });

  it("keeps the admin's order when nothing was chosen", () => {
    expect(withMomentFirst({}, photos)).toEqual(photos);
    expect(withMomentFirst({}, [])).toEqual([]);
  });
});

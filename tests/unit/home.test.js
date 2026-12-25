import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { CONFIG_DEFAULTS, coupleNames, scriptNames, validateConfig } from "../../src/js/config.js";
import { trace } from "../../src/js/handwriting.js";
import { dressPage, homeOf } from "../../src/js/home.js";
import { letterContent } from "../../src/js/letter.js";

const may = validateConfig(CONFIG_DEFAULTS, "may");
const non = validateConfig(CONFIG_DEFAULTS, "non");

describe("two invitations, one site", () => {
  it("knows which one from the address", () => {
    expect(["/", "/non", "/non/", "/nonsense", "/gallery"].map(homeOf)).toEqual(["may", "non", "non", "may", "may"]);
  });

  it("puts the name of the host first", () => {
    expect([coupleNames(may), scriptNames(may)]).toEqual(["เมย์ & นนท์", "May & Non"]);
    expect([coupleNames(non), scriptNames(non)]).toEqual(["นนท์ & เมย์", "Non & May"]);
    expect(letterContent(non).sign).toContain("นนท์ & เมย์");
  });

  it("gives the groom's home its own day, which the sheet can change", () => {
    expect(non.event_date_iso).not.toBe(may.event_date_iso);
    const c = { ...CONFIG_DEFAULTS, non_event_date_iso: "2027-04-04", non_venue_name: "" };
    expect(validateConfig(c, "non").event_date_iso).toBe("2027-04-04");
    expect(validateConfig(c, "non").venue_name).toBe(non.venue_name); // an empty cell changes nothing
    expect(validateConfig(c, "may").event_date_iso).toBe(CONFIG_DEFAULTS.event_date_iso);
  });

  it("sends the groom's page out blue, and leaves the bride's alone", () => {
    const html = readFileSync("index.html", "utf-8");
    expect(dressPage(html, "may")).toBe(html);
    const blue = dressPage(html, "non");
    expect(blue).toContain('data-home="non"');
    expect(blue).toContain("/garden/blue/m/corner-a.webp 900w, /garden/blue/corner-a.webp");
    expect(blue).toContain("/garden/one-pink.webp"); // the dress code is not repainted
    expect(blue).not.toMatch(/#f8dedb|\/garden\/gate\.webp/);
  });
});

describe("the words of the Quran", () => {
  it("stay letter for letter as checked, on both cards", () => {
    const html = readFileSync("index.html", "utf-8");
    for (const page of [html, dressPage(html, "non")]) {
      expect(page).toContain('aria-label="بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ">﷽</p>');
      expect(page).toContain("<span>وَجَعَلَ بَيْنَكُم</span> <span>مَّوَدَّةً وَرَحْمَةً</span>");
    }
    // the font only holds the letters named in its address
    const text = decodeURIComponent(html.match(/&text=([^&"]+)/)[1]);
    for (const letter of "﷽وَجَعَلَ بَيْنَكُممَّوَدَّةً وَرَحْمَةً") expect(text).toContain(letter);
  });
});

describe("the pen", () => {
  it("writes Arabic from right to left", () => {
    const skel = new Uint8Array(12 * 3);
    [1, 2, 3, 7, 8, 9].forEach((x) => (skel[12 + x] = 1)); // two short strokes
    const starts = (rtl) => trace(skel, 12, 3, rtl).map((path) => path[0][0]);
    expect(starts(false)).toEqual([1, 7]);
    expect(starts(true)).toEqual([9, 3]);
  });
});

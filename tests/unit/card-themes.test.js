import { existsSync } from "fs";
import { describe, it, expect, vi } from "vitest";
import layout from "../../src/js/card-layout.json";
import { THEMES, cardText, drawInviteCard, themesFor } from "../../src/js/card-themes.js";
import { CONFIG_DEFAULTS, validateConfig } from "../../src/js/config.js";
import { guestFrom, qrLink } from "../../src/js/letter.js";

const cfg = (over) => validateConfig({ ...CONFIG_DEFAULTS, ...over });

describe("the words on a picture card", () => {
  it("come from the admin page's settings", () => {
    expect(cardText(cfg(), "ต้น")).toMatchObject({
      guest: "คุณต้น",
      event: "ร่วมงานวาลีมะห์",
      day: "14",
      mm: "03",
      yy: "70",
      week: "วันอาทิตย์",
      mon: "มีนาคม",
      year: "2570",
      start: "เริ่มงาน 09.00 น.",
      time: "วันอาทิตย์ 09.00 น.",
      place: "แป-ระ ท่าแพ สตูล",
    });
  });

  it("never give a meal time, even while the sheet still holds one", () => {
    const words = Object.values(cardText(cfg({ event_time_lunch: "13:00" }))).join(" ");
    expect(words).not.toMatch(/อาหาร|13[.:]00|lunch|\bone\b/i);
  });

  it("are few in English: a plain date and the hour in words", () => {
    expect(cardText(cfg(), "Mr. James")).toMatchObject({
      guest_en: "Mr. James",
      date_en: "14.03.2027",
      when_en: "Sunday morning",
      from_en: "from nine o’clock",
      both_en: "Sunday morning, from nine o’clock",
    });
    const said = (event_time_ceremony) => cardText(cfg({ event_time_ceremony })).both_en;
    expect(said("10:30")).toBe("Sunday morning, from half past ten");
    expect(said("13:00")).toBe("Sunday afternoon, from one o’clock");
    expect(said("18:15")).toBe("Sunday evening, from quarter past six");
  });

  it("shorten a place only by ตำบล อำเภอ จังหวัด in front of a name", () => {
    expect(cardText(cfg({ venue_name: "บ้านสวน" })).place).toBe("บ้านสวน");
    expect(cardText(cfg({ venue_name: "หอประชุมอำเภอ, จังหวัดสตูล" })).place).toBe("หอประชุมอำเภอ สตูล");
  });
});

describe("the looks", () => {
  it("each have their pictures and a place for every live word", () => {
    const words = cardText(cfg(), "ต้น");
    for (const { id } of THEMES) {
      for (const file of [id, `${id}-to`, `${id}-s`]) expect(existsSync(`public/cards/${file}.webp`), file).toBe(true);
      for (const variant of ["plain", "to"]) {
        const { runs, qr } = layout[id][variant];
        for (const { k } of runs) expect(words, `${id} ${k}`).toHaveProperty(k);
        expect(runs.some(({ k }) => k.startsWith("guest"))).toBe(variant === "to");
        expect(qr.w).toBeGreaterThan(190);
      }
    }
  });

  it("with the date in the picture go when the date changes", () => {
    const ids = (c) => themesFor(c).map((t) => t.id);
    expect(ids(cfg())).toContain("en-figures");
    expect(ids(cfg({ event_date_iso: "2027-03-15" }))).not.toContain("en-figures");
  });
});

describe("the QR code's short link", () => {
  const read = (link) => guestFrom(Object.fromEntries(new URL(link).searchParams));

  it("carries Thai and Latin names there and back", () => {
    for (const name of ["คุณลุงสมชายและครอบครัว", "Mr. James Whitfield", "ป้าแดง (บ้านสวน) ๑๒", "น้ำผึ้ง ฟ้า"]) {
      const link = qrLink("https://x.test", name);
      expect(link).toMatch(/^https:\/\/x\.test\/\?g=[\w-]+$/);
      expect(read(link)).toBe(name);
    }
  });

  it("is far shorter than the spelled-out one, even for the longest name", () => {
    expect(qrLink("https://x.test", "ก".repeat(60)).length).toBeLessThan(80);
    expect(read(qrLink("https://x.test", "ก".repeat(60)))).toBe(`${"ก".repeat(39)}…`);
  });

  it("falls back to ?to= for letters outside the Thai code page", () => {
    expect(qrLink("https://x.test", "José")).toBe("https://x.test/?to=Jos%C3%A9");
    expect(qrLink("https://x.test", "")).toBe("https://x.test/");
  });

  it("opens the plain invitation when damaged; ?to= wins", () => {
    expect(guestFrom({ g: "%%%" })).toBe("");
    expect(guestFrom({ to: "ต้น", g: "abc" })).toBe("ต้น");
    expect(guestFrom()).toBe("");
  });
});

describe("the lettering on a picture card", () => {
  it("waits for the list of web fonts, which Safari brings in late", async () => {
    let arrive;
    window.__fontsCss = new Promise((ok) => (arrive = ok));
    const load = vi.fn(() => Promise.resolve([]));
    Object.defineProperty(document, "fonts", { value: { load }, configurable: true });
    HTMLImageElement.prototype.decode = () => Promise.reject(); // jsdom cannot draw
    drawInviteCard(cfg(), "ต้น", THEMES[0]).catch(() => {});
    await new Promise((ok) => setTimeout(ok, 20));
    expect(load).not.toHaveBeenCalled();
    arrive();
    await vi.waitFor(() => expect(load).toHaveBeenCalled());
    delete window.__fontsCss;
    delete document.fonts;
    delete HTMLImageElement.prototype.decode;
  });
});

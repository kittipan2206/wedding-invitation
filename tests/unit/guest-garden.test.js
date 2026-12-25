import { beforeEach, describe, expect, it } from "vitest";
import { kindOf, plantFlower, rememberMine, showGarden, slotOf } from "../../src/js/guest-garden.js";

const flowers = () => [...document.querySelectorAll(".guest-flower:not(.is-couple)")];
const couple = () => [...document.querySelectorAll(".is-couple")];
const slot = (name) =>
  flowers().find((f) => f.getAttribute("aria-label").endsWith(name)).style.getPropertyValue("--slot");

describe("guests' garden", () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML =
      `<p id="garden-hint"></p><footer><div id="guest-garden"><div id="guest-garden-bed"></div></div>
       <div id="garden-note" hidden><p class="garden-note-msg"></p><p class="garden-note-name"></p></div></footer>`;
  });

  it("is never empty: the couple's two stand side by side in the middle, May first", () => {
    showGarden();
    expect(couple().map((f) => f.style.getPropertyValue("--slot"))).toEqual(["-1", "1"]);
    expect(couple().map((f) => f.querySelector("img").getAttribute("src"))).toEqual(["/garden/stem-1.webp", "/garden/stem-6.webp"]);
    expect(document.getElementById("garden-hint").textContent).toBe("เราปลูกไว้ให้แล้วสองดอก\nดอกต่อไปเป็นของคุณ");
    couple()[0].click();
    expect(document.querySelector(".garden-note-name").textContent).toBe("จาก เมย์");
    couple()[1].click();
    expect(document.querySelector(".garden-note-name").textContent).toBe("จาก นนท์");
  });

  it("gives every flower its own place, spreading from the middle", () => {
    const slots = Array.from({ length: 101 }, (_, i) => slotOf(i));
    expect(slots.slice(0, 5)).toEqual([-1, 1, -2.5, 2.5, -3.5]);
    expect(new Set(slots).size).toBe(101);
  });

  it("never moves a flower or changes its kind when another is planted", () => {
    const old = { name: "ต้น", message: "ยินดีด้วย" };
    showGarden([{ name: "ฟ้า", message: "รักกันนานๆ" }, old]);
    const before = slot("ต้น");
    const kind = kindOf(old);
    plantFlower({ name: "แดง", message: "มีความสุขมากๆ" });
    expect(flowers()).toHaveLength(3);
    expect(slot("ต้น")).toBe(before);
    expect(kindOf(old)).toBe(kind);
    expect(kind).toBeGreaterThanOrEqual(1);
    expect(kind).toBeLessThanOrEqual(6);
  });

  it("marks the guest's own flower and survives an unreachable backend", () => {
    const mine = { name: "ฟ้า", message: "ยินดี" };
    rememberMine(mine);
    showGarden([mine, { name: "ต้น", message: "ยินดี" }]);
    expect(document.querySelectorAll(".is-mine")).toHaveLength(1);
    expect(document.getElementById("garden-hint").textContent).toContain("2 ดอกจากแขก");
    showGarden(null);
    expect(flowers()).toHaveLength(0);
    expect(couple()).toHaveLength(2);
  });
});

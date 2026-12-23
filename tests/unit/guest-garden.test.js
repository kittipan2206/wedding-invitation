import { beforeEach, describe, expect, it } from "vitest";
import { kindOf, plantFlower, rememberMine, showGarden, slotOf } from "../../src/js/guest-garden.js";

const flowers = () => [...document.querySelectorAll(".guest-flower")];
const slot = (name) =>
  flowers().find((f) => f.getAttribute("aria-label").endsWith(name)).style.getPropertyValue("--slot");

describe("guests' garden", () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML =
      '<p id="garden-hint"></p><div id="guest-garden"><div id="guest-garden-bed"></div></div>';
  });

  it("gives every flower its own place, spreading from the middle", () => {
    const slots = Array.from({ length: 101 }, (_, i) => slotOf(i));
    expect(slots.slice(0, 5).map((s) => s + 0)).toEqual([0, 1, -1, 2, -2]);
    expect(new Set(slots.map((s) => s + 0)).size).toBe(101);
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
    showGarden(null);
    expect(flowers()).toHaveLength(0);
    expect(document.getElementById("garden-hint").textContent).toContain("รอดอกแรก");
  });
});

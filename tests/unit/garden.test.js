import { describe, it, expect } from "vitest";
import { archOpen, bloomProgress, butterflyAt, gateLayer, petalAt } from "../../src/js/garden.js";
import { headProgress } from "../../src/js/flowers-open.js";
import { springStep } from "../../src/js/scroll-feel.js";

describe("bloomProgress", () => {
  const at = (d) => bloomProgress("2027-02-28", new Date(d));

  it("is a bud long before, opens as the day nears, full on the day", () => {
    expect(at("2026-01-01")).toBe(0.12);
    expect(at("2027-01-01")).toBeGreaterThan(at("2026-12-01"));
    expect(at("2027-02-28T09:00:00+07:00")).toBe(1);
    expect(at("2027-06-01")).toBe(1);
  });

  it("shows the open flower when the sheet's date is unreadable", () => {
    expect(bloomProgress("soon")).toBe(1);
  });
});

describe("gateLayer", () => {
  it("grows as the eye nears an arch, and is gone once passed", () => {
    expect(gateLayer(2, 1).scale).toBeGreaterThan(gateLayer(2, 0).scale);
    expect(gateLayer(2, 1).opacity).toBe(1);
    expect(gateLayer(2, 2).opacity).toBe(0);
    expect(gateLayer(2, 9).scale).toBeGreaterThan(0); // never flips or hits infinity
  });
});

describe("springStep — the weight of the page", () => {
  it("follows a push, then swings back once and settles at rest", () => {
    const s = { x: 0, v: 0 };
    for (let i = 0; i < 30; i++) springStep(s, 1, 1 / 60);
    expect(s.x).toBeGreaterThan(0.5);
    let low = 0;
    for (let i = 0; i < 240; i++) low = Math.min(low, springStep(s, 0, 1 / 60).x);
    expect(low).toBeLessThan(0); // a soft overshoot…
    expect(low).toBeGreaterThan(-0.5);
    expect(Math.abs(s.x)).toBeLessThan(0.005); // …then still
  });
  it("stays stable on the slowest frame it is given", () => {
    const s = { x: 0, v: 0 };
    for (let i = 0; i < 300; i++) springStep(s, 1, 0.034);
    expect(s.x).toBeCloseTo(1, 1);
  });
});

describe("petalAt", () => {
  const p = { a: 1, far: 0.8, late: 0.5, off: 0, turn: 3 };
  it("starts outside the screen, unseen, and settles inside it", () => {
    const from = petalAt(p, 0, 400, 800);
    expect(from.alpha).toBe(0);
    expect(Math.hypot(from.x - 200, from.y - 400)).toBeGreaterThan(500);
    const to = petalAt(p, 1, 400, 800);
    expect(to.alpha).toBe(1);
    expect(to.x > 0 && to.x < 400 && to.y > 0 && to.y < 800).toBe(true);
  });
});

describe("the garden opens as the guest comes near", () => {
  it("flowers at the feet of an arch open first, and all are open by the end", () => {
    expect(headProgress(0, 0)).toBe(0);
    expect(headProgress(0.3, 0)).toBe(1);
    expect(headProgress(0.3, 1)).toBe(0);
    expect(headProgress(1, 1)).toBe(1);
  });
  it("an arch is only leaves from afar and in full flower when walked through", () => {
    expect(archOpen(5, 0)).toBe(0);
    expect(archOpen(5, 5)).toBe(1);
  });
  it("butterflies fly at first and are at rest at the end, each in its own place", () => {
    expect([0, 1].map((i) => butterflyAt(i, 0).perched)).toEqual([false, false]);
    const end = [0, 1].map((i) => butterflyAt(i, 99));
    expect(end.every((b) => b.perched)).toBe(true);
    expect(end[0].x).not.toBe(end[1].x);
  });
});

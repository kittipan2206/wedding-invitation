import { describe, it, expect } from "vitest";
import { bloomProgress } from "../../src/js/garden.js";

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

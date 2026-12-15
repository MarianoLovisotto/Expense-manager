import { isValidIsoDate } from "@expense-manager/shared";
import { describe, expect, it } from "vitest";
import { buildDemoExpenses, DEMO_EXTRA_CATEGORIES } from "./demoData.js";
import { DEFAULT_CATEGORIES } from "./categories.js";

const monthsOf = (today: string) => [
  ...new Set(buildDemoExpenses(today).map((e) => e.date.slice(0, 7))),
];

describe("buildDemoExpenses", () => {
  it("covers the current month and the two before it, never after today", () => {
    const sample = buildDemoExpenses("2026-12-14");
    expect(monthsOf("2026-12-14")).toEqual(["2026-10", "2026-11", "2026-12"]);
    // The current month only has what happened up to today: the 13th is there, the 16th isn't.
    expect(sample.every((e) => e.date <= "2026-12-14")).toBe(true);
    expect(sample.some((e) => e.date === "2026-12-13")).toBe(true);
    expect(sample.some((e) => e.date === "2026-12-16")).toBe(false);
  });

  it("crosses the year boundary", () => {
    expect(monthsOf("2027-01-20")).toEqual(["2026-11", "2026-12", "2027-01"]);
  });

  it("moves days past the end of a short month to its last day", () => {
    // Two months before April is February: the 31st becomes the 28th (2026 is not a leap year).
    const sample = buildDemoExpenses("2026-04-30");
    expect(sample.every((e) => isValidIsoDate(e.date))).toBe(true);
    expect(sample.some((e) => e.date === "2026-02-28")).toBe(true);
  });

  it("on the 1st still has the previous months' data", () => {
    const sample = buildDemoExpenses("2026-12-01");
    expect(sample.filter((e) => e.date.startsWith("2026-12")).length).toBeGreaterThan(0);
    expect(sample.filter((e) => e.date < "2026-12-01").length).toBeGreaterThan(50);
  });

  it("uses only known categories and exact numeric(12,2) amounts", () => {
    const names = new Set([...DEFAULT_CATEGORIES.map((c) => c.name), ...DEMO_EXTRA_CATEGORIES]);
    for (const expense of buildDemoExpenses("2026-12-31")) {
      expect(names.has(expense.category)).toBe(true);
      expect(expense.amount).toMatch(/^[1-9]\d*\.00$/);
    }
  });
});

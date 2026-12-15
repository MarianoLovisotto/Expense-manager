import type { RecurringRule } from "@expense-manager/shared";
import { describe, expect, it } from "vitest";
import { amountToInput, buildRulePatch, dayFromDate, describeSchedule } from "./recurring";

describe("describeSchedule", () => {
  it.each([
    ["weekly", 5, "Todos los viernes"],
    ["weekly", 6, "Todos los sábados"],
    ["weekly", 1, "Todos los lunes"],
    ["monthly", 10, "El 10 de cada mes"],
    ["monthly", 31, "El 31 de cada mes (o el último día)"],
  ] as const)("%s %d → %s", (frequency, day, text) => {
    expect(describeSchedule(frequency, day)).toBe(text);
  });
});

describe("dayFromDate", () => {
  it("returns the ISO weekday or the day of the month", () => {
    // 2026-03-01 is a Sunday.
    expect(dayFromDate("weekly", "2026-03-01")).toBe(7);
    expect(dayFromDate("monthly", "2026-03-01")).toBe(1);
  });
});

describe("amountToInput", () => {
  it("uses the decimal comma", () => {
    expect(amountToInput("500000.50")).toBe("500000,50");
  });
});

describe("buildRulePatch", () => {
  const rule: RecurringRule = {
    id: "01a2682f-3000-7000-8000-000000000001",
    description: "Alquiler",
    amount: "500000.00",
    categoryId: "01a2682f-184d-757b-810a-061e3cf8a5e2",
    frequency: "monthly",
    day: 10,
    startDate: "2026-01-01",
    hasHistory: false,
  };
  const { id: _id, hasHistory: _h, ...same } = rule;

  it("is empty when nothing changed", () => {
    expect(buildRulePatch(rule, same)).toEqual({});
  });

  it("sends frequency and day together, even if only the day changed", () => {
    expect(buildRulePatch(rule, { ...same, day: 5 })).toEqual({ frequency: "monthly", day: 5 });
  });

  it("only sends the start date when the rule has no history", () => {
    const changed = { ...same, startDate: "2026-02-01", amount: "600000" };
    expect(buildRulePatch(rule, changed)).toEqual({ startDate: "2026-02-01", amount: "600000" });
    expect(buildRulePatch({ ...rule, hasHistory: true }, changed)).toEqual({ amount: "600000" });
  });
});

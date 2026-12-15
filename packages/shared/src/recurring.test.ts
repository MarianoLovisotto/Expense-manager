import { describe, expect, it } from "vitest";
import {
  isValidRecurringDay,
  recurringRuleCreateSchema,
  recurringRuleUpdateSchema,
} from "./recurring.js";

const rule = {
  description: "Alquiler",
  amount: "500000",
  categoryId: "0193f2a0-0000-7000-8000-000000000000",
  frequency: "monthly",
  day: 10,
  startDate: "2026-01-01",
};

describe("isValidRecurringDay", () => {
  it.each([
    ["weekly", 1, true],
    ["weekly", 7, true],
    ["weekly", 8, false],
    ["monthly", 31, true],
    ["monthly", 32, false],
    ["monthly", 0, false],
    ["monthly", 1.5, false],
  ] as const)("%s day %d → %s", (frequency, day, valid) => {
    expect(isValidRecurringDay(frequency, day)).toBe(valid);
  });
});

describe("recurringRuleCreateSchema", () => {
  it("accepts a valid rule", () => {
    expect(recurringRuleCreateSchema.safeParse(rule).success).toBe(true);
  });

  it("checks the day against the frequency, with a message for the form", () => {
    const result = recurringRuleCreateSchema.safeParse({ ...rule, frequency: "weekly", day: 10 });
    expect(result.success).toBe(false);
    expect(result.error?.issues).toMatchObject([{ path: ["day"], message: "Elegí un día válido" }]);
  });
});

describe("recurringRuleUpdateSchema", () => {
  const today = "2026-02-15";

  it.each([
    ["an amount", { amount: "100", today }],
    ["a new schedule", { frequency: "weekly", day: 5, today }],
    ["a start date", { startDate: "2026-02-01", today }],
  ])("accepts %s", (_, patch) => {
    expect(recurringRuleUpdateSchema.safeParse(patch).success).toBe(true);
  });

  it.each([
    ["nothing to update", { today }],
    ["a day without its frequency", { day: 5, today }],
    ["a frequency without its day", { frequency: "weekly", today }],
    ["a day that doesn't fit the frequency", { frequency: "weekly", day: 8, today }],
    ["no today", { amount: "100" }],
  ])("rejects %s", (_, patch) => {
    expect(recurringRuleUpdateSchema.safeParse(patch).success).toBe(false);
  });
});

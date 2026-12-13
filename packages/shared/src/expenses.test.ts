import { describe, expect, it } from "vitest";
import {
  amountSchema,
  expenseCreateSchema,
  expenseListQuerySchema,
  expenseUpdateSchema,
  normalizeDescription,
} from "./expenses.js";

describe("amountSchema", () => {
  it.each(["1", "1500", "1500.5", "1500.50", "0.01", " 25 ", "9999999999.99"])(
    "accepts %j",
    (amount) => {
      expect(amountSchema.safeParse(amount).success).toBe(true);
    },
  );

  it.each([
    ["0", "zero"],
    ["0.00", "zero with decimals"],
    ["-5", "negative"],
    ["1,5", "comma (the form normalizes it before sending)"],
    ["1.555", "more than 2 decimals"],
    ["12345678901", "more than 10 integer digits"],
    ["abc", "not a number"],
    ["", "empty"],
  ])("rejects %j (%s)", (amount) => {
    expect(amountSchema.safeParse(amount).success).toBe(false);
  });

  it("only accepts strings: amounts never travel as JS numbers", () => {
    expect(amountSchema.safeParse(1500).success).toBe(false);
  });
});

describe("normalizeDescription", () => {
  it("lowercases, trims and collapses inner spaces", () => {
    expect(normalizeDescription("  Uber   EATS ")).toBe("uber eats");
    expect(normalizeDescription("Café")).toBe("café");
  });
});

describe("expenseCreateSchema", () => {
  const valid = { description: "Supermercado", amount: "1500", date: "2026-03-10" };

  it("makes categoryId optional (the API then applies a rule or the fallback)", () => {
    expect(expenseCreateSchema.safeParse(valid).success).toBe(true);
  });

  it("trims the description and rejects a blank one", () => {
    expect(expenseCreateSchema.parse({ ...valid, description: "  Pan " }).description).toBe("Pan");
    expect(expenseCreateSchema.safeParse({ ...valid, description: "   " }).success).toBe(false);
  });

  it("rejects a date that doesn't exist", () => {
    expect(expenseCreateSchema.safeParse({ ...valid, date: "2026-02-30" }).success).toBe(false);
  });
});

describe("expenseUpdateSchema", () => {
  it("needs at least one field", () => {
    expect(expenseUpdateSchema.safeParse({}).success).toBe(false);
    expect(expenseUpdateSchema.safeParse({ amount: "10" }).success).toBe(true);
  });
});

describe("expenseListQuerySchema", () => {
  it("needs exactly one of date or month", () => {
    expect(expenseListQuerySchema.safeParse({ date: "2026-03-10" }).success).toBe(true);
    expect(expenseListQuerySchema.safeParse({ month: "2026-03" }).success).toBe(true);
    expect(expenseListQuerySchema.safeParse({}).success).toBe(false);
    expect(expenseListQuerySchema.safeParse({ date: "2026-03-10", month: "2026-03" }).success).toBe(
      false,
    );
  });
});

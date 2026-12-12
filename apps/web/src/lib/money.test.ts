import { amountSchema } from "@expense-manager/shared";
import { describe, expect, it } from "vitest";
import {
  formatAmount,
  formatSignedAmount,
  normalizeAmountInput,
  subtractAmounts,
  sumAmounts,
} from "./money";

describe("normalizeAmountInput (Argentine format → API format)", () => {
  it.each([
    ["1500", "1500"],
    ["1500,50", "1500.50"],
    ["1.500,50", "1500.50"],
    ["1.500", "1500"], // dots grouping 3 digits are thousands
    ["1.234.567", "1234567"],
    ["1500.5", "1500.5"], // otherwise the dot is the decimal point
    ["12.5", "12.5"],
    ["$ 1.500", "1500"],
    ["0,5", "0.5"],
  ])("%j → %j", (input, expected) => {
    expect(normalizeAmountInput(input)).toBe(expected);
  });

  it("leaves invalid input for the schema to reject", () => {
    expect(amountSchema.safeParse(normalizeAmountInput("1,555")).success).toBe(false);
    expect(amountSchema.safeParse(normalizeAmountInput("abc")).success).toBe(false);
  });
});

describe("exact arithmetic in cents", () => {
  it("sums without float errors", () => {
    // With floats, 0.1 + 0.2 is 0.30000000000000004.
    expect(sumAmounts(["0.10", "0.20"])).toBe("0.30");
    expect(sumAmounts(["1500.50", "0.10", "0.20", "999.99"])).toBe("2500.79");
    expect(sumAmounts([])).toBe("0.00");
  });

  it("subtracts with sign", () => {
    expect(subtractAmounts("1600.75", "50.00")).toBe("1550.75");
    expect(subtractAmounts("50.00", "1600.75")).toBe("-1550.75");
    expect(subtractAmounts("0.10", "0.30")).toBe("-0.20");
  });
});

describe("formatting", () => {
  // Intl may use a non-breaking space between "$" and the number: normalize it to compare.
  const plain = (text: string) => text.replace(/\s/g, " ");

  it("formats exact strings in es-AR", () => {
    expect(plain(formatAmount("1500.50"))).toBe("$ 1.500,50");
    expect(plain(formatAmount("9999999999.99"))).toBe("$ 9.999.999.999,99");
  });

  it("shows an explicit sign for differences", () => {
    expect(plain(formatSignedAmount("250.00"))).toBe("+$ 250,00");
    expect(plain(formatSignedAmount("-250.00"))).toBe("-$ 250,00");
    expect(plain(formatSignedAmount("0.00"))).toBe("$ 0,00");
  });
});

import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  daysInMonth,
  daysInPeriod,
  isoDateSchema,
  isoWeekday,
  isValidIsoDate,
  monthRange,
  monthsInPeriod,
  todayLocal,
  yearMonthSchema,
} from "./dates.js";

// shared has no Node types (it must not depend on Node); tests only need to read TZ.
declare const process: { env: Record<string, string | undefined> };

// Offset (getTimezoneOffset, in minutes) on 2026-01-01 for each configured zone.
const EXPECTED_OFFSET: Record<string, number> = {
  "America/Argentina/Buenos_Aires": 180,
  UTC: 0,
  "Pacific/Kiritimati": -840,
};

describe("test environment", () => {
  // Guard: if the zone weren't applied, every project would silently run in the machine's zone.
  it("runs in the configured time zone", () => {
    const tz = process.env.TZ ?? "";
    expect(EXPECTED_OFFSET).toHaveProperty([tz]);
    expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(EXPECTED_OFFSET[tz]);
  });
});

describe("isValidIsoDate", () => {
  it.each([
    ["2026-03-10", true],
    ["2024-02-29", true], // leap year
    ["2000-02-29", true], // divisible by 400: leap
    ["1900-02-29", false], // divisible by 100 but not 400: not leap
    ["2026-02-29", false],
    ["2026-02-30", false],
    ["2026-04-31", false],
    ["2026-13-01", false],
    ["2026-00-10", false],
    ["2026-3-1", false],
    ["10/03/2026", false],
    ["", false],
  ])("%s → %s", (date, expected) => {
    expect(isValidIsoDate(date)).toBe(expected);
  });

  it("is what isoDateSchema uses", () => {
    expect(isoDateSchema.safeParse("2026-02-30").success).toBe(false);
    expect(isoDateSchema.safeParse("2026-02-28").success).toBe(true);
  });
});

describe("yearMonthSchema", () => {
  it.each([
    ["2026-03", true],
    ["2026-12", true],
    ["2026-13", false],
    ["2026-00", false],
    ["2026-3", false],
  ])("%s → %s", (value, expected) => {
    expect(yearMonthSchema.safeParse(value).success).toBe(expected);
  });
});

describe("daysInMonth", () => {
  it("handles every month length", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => daysInMonth(2026, m))).toEqual([
      31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
    ]);
    expect(daysInMonth(2024, 2)).toBe(29);
  });
});

describe("todayLocal", () => {
  // The v1-style bug: new Date().toISOString().slice(0, 10) returns the UTC date. Late at night in
  // Buenos Aires, or early in the morning in Kiritimati, that's a different day.
  it("returns the local date, not the UTC date", () => {
    expect(todayLocal(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
    expect(todayLocal(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05");
  });
});

describe("addDays", () => {
  it.each([
    ["2026-01-31", 1, "2026-02-01"],
    ["2026-12-31", 1, "2027-01-01"],
    ["2026-03-01", -1, "2026-02-28"],
    ["2024-03-01", -1, "2024-02-29"],
    ["2026-03-10", 0, "2026-03-10"],
    ["2026-03-10", 30, "2026-04-09"],
  ])("%s %+d → %s", (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });

  it("rejects an invalid date", () => {
    expect(() => addDays("2026-02-30", 1)).toThrow();
  });
});

describe("isoWeekday", () => {
  it("numbers Monday as 1 and Sunday as 7", () => {
    expect(isoWeekday("2026-03-02")).toBe(1); // Monday
    expect(isoWeekday("2026-01-01")).toBe(4); // Thursday
    expect(isoWeekday("2026-03-01")).toBe(7); // Sunday
  });
});

describe("addMonths and monthRange", () => {
  it("crosses year boundaries", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-03", 12)).toBe("2027-03");
  });

  it("gives a half-open range [start, end)", () => {
    expect(monthRange("2026-02")).toEqual({ start: "2026-02-01", end: "2026-03-01" });
    expect(monthRange("2026-12")).toEqual({ start: "2026-12-01", end: "2027-01-01" });
  });
});

describe("averaging periods", () => {
  it("daysInPeriod: whole past month, elapsed days of the current one, none for a future one", () => {
    expect(daysInPeriod("2026-02", "2026-03-15")).toBe(28);
    expect(daysInPeriod("2026-03", "2026-03-15")).toBe(15);
    expect(daysInPeriod("2026-04", "2026-03-15")).toBe(0);
  });

  it("monthsInPeriod: same criterion for a year", () => {
    expect(monthsInPeriod("2025", "2026-03-15")).toBe(12);
    expect(monthsInPeriod("2026", "2026-03-15")).toBe(3);
    expect(monthsInPeriod("2027", "2026-03-15")).toBe(0);
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import { anonymous, categoriesOf, createTestUser, type TestUser } from "../test/helpers.js";

// Hand-built data with known expected values. Every test only reads, so it's loaded once.
let me: TestUser;
let C: string;
let T: string;
let F: string;

beforeAll(async () => {
  me = await createTestUser();
  const ids = await categoriesOf(me);
  [C, T, F] = [ids.byName("Comida"), ids.byName("Transporte"), ids.fallback];
  const data: [string, string, string][] = [
    ["2026-02-28", T, "50.00"],
    ["2026-03-01", C, "100.00"], // a Sunday: week 1 is just March 1
    ["2026-03-02", C, "200.50"],
    ["2026-03-08", T, "300.00"],
    ["2026-03-09", F, "0.25"],
    ["2026-03-31", C, "1000.00"],
    ["2026-04-01", C, "70.00"],
    ["2026-01-15", T, "400.00"],
    ["2025-12-31", C, "999.99"],
  ];
  for (const [date, categoryId, amount] of data) {
    const res = await me.post("/expenses", {
      description: `Gasto ${date}`,
      amount,
      date,
      categoryId,
    });
    expect(res.status).toBe(201);
  }
});

// Postgres returns exact decimals ("106.7166666666666667"): compare them as numbers.
const approx = (value: string | null) => Number(value);

describe("GET /api/stats/monthly", () => {
  it("computes the month's totals, breakdown and highest expense", async () => {
    const { body } = await me.get("/stats/monthly?month=2026-03&today=2026-03-15");
    expect(body).toMatchObject({ total: "1600.75", expenseCount: 5 });
    expect(
      body.byCategory.map((c: { categoryId: string; total: string; expenseCount: number }) => [
        c.categoryId,
        c.total,
        c.expenseCount,
      ]),
    ).toEqual([
      [C, "1300.50", 3],
      [T, "300.00", 1],
      [F, "0.25", 1],
    ]);
    expect(approx(body.byCategory[0].percentage)).toBeCloseTo((1300.5 * 100) / 1600.75, 10);
    const sum = body.byCategory.reduce(
      (s: number, c: { percentage: string }) => s + Number(c.percentage),
      0,
    );
    expect(sum).toBeCloseTo(100, 10);
    expect(body.highestExpense).toMatchObject({ amount: "1000.00", date: "2026-03-31" });
  });

  it("returns every day of the month, including days with no expenses", async () => {
    const { body } = await me.get("/stats/monthly?month=2026-03&today=2026-03-15");
    expect(body.days).toHaveLength(31);
    expect(body.days[0]).toEqual({ date: "2026-03-01", total: "100.00" });
    expect(body.days[2]).toEqual({ date: "2026-03-03", total: "0.00" });
  });

  it.each([
    ["the current month: days elapsed", "2026-03-15", 15, 1600.75 / 15],
    ["a past month: all its days", "2026-04-10", 31, 1600.75 / 31],
  ])("averages over %s", async (_, today, days, average) => {
    const { body } = await me.get(`/stats/monthly?month=2026-03&today=${today}`);
    expect(body.daysInPeriod).toBe(days);
    expect(approx(body.dailyAverage)).toBeCloseTo(average, 10);
  });

  it("has no average for a future month", async () => {
    const { body } = await me.get("/stats/monthly?month=2026-03&today=2026-02-10");
    expect(body).toMatchObject({ daysInPeriod: 0, dailyAverage: null });
  });

  it("handles an empty month", async () => {
    const { body } = await me.get("/stats/monthly?month=2026-05&today=2026-06-01");
    expect(body).toMatchObject({ total: "0.00", byCategory: [], highestExpense: null });
  });
});

describe("GET /api/stats/weekly", () => {
  it("clips Monday-to-Sunday weeks to the month", async () => {
    const { body } = await me.get("/stats/weekly?month=2026-03");
    const weeks = body.weeks as {
      start: string;
      end: string;
      dayCount: number;
      total: string;
      dailyAverage: string;
      isHighest: boolean;
    }[];
    expect(weeks.map((w) => [w.start, w.end, w.dayCount])).toEqual([
      ["2026-03-01", "2026-03-01", 1],
      ["2026-03-02", "2026-03-08", 7],
      ["2026-03-09", "2026-03-15", 7],
      ["2026-03-16", "2026-03-22", 7],
      ["2026-03-23", "2026-03-29", 7],
      ["2026-03-30", "2026-03-31", 2],
    ]);
    expect(weeks.map((w) => Number(w.total))).toEqual([100, 500.5, 0.25, 0, 0, 1000]);
    expect(approx(weeks[1]!.dailyAverage)).toBeCloseTo(500.5 / 7, 10);
    // The highest week is decided by total: the 2-day week at the end of the month.
    expect(weeks.map((w) => w.isHighest)).toEqual([false, false, false, false, false, true]);
  });

  it("has no highest week in a month without expenses (June 2026 starts on a Monday)", async () => {
    const { body } = await me.get("/stats/weekly?month=2026-06");
    expect(body.weeks).toHaveLength(5);
    expect(body.weeks[0]).toMatchObject({ start: "2026-06-01", end: "2026-06-07" });
    expect(body.weeks.some((w: { isHighest: boolean }) => w.isHighest)).toBe(false);
  });
});

describe("GET /api/stats/yearly", () => {
  it("summarizes the current year over the months elapsed", async () => {
    const { body } = await me.get("/stats/yearly?year=2026&today=2026-03-15");
    expect(body).toMatchObject({ total: "2120.75", monthsInPeriod: 3 });
    expect(approx(body.monthlyAverage)).toBeCloseTo(2120.75 / 3, 10);
    expect(body.months).toHaveLength(12);
    expect(body.months.slice(0, 4).map((m: { total: string }) => Number(m.total))).toEqual([
      400, 50, 1600.75, 70,
    ]);
    const flagged = (flag: "isHighest" | "isLowest") =>
      body.months
        .filter((m: Record<string, unknown>) => m[flag])
        .map((m: { month: string }) => m.month);
    expect(flagged("isHighest")).toEqual(["2026-03"]);
    // March is in progress, so only January and February compete for the lowest month.
    expect(flagged("isLowest")).toEqual(["2026-02"]);
    expect(body.byCategory.map((c: { total: string }) => c.total)).toEqual([
      "1370.50",
      "750.00",
      "0.25",
    ]);
  });

  it("uses all 12 months for a past year", async () => {
    const { body } = await me.get("/stats/yearly?year=2025&today=2026-03-15");
    expect(body).toMatchObject({ total: "999.99", monthsInPeriod: 12 });
    expect(body.months.find((m: { isHighest: boolean }) => m.isHighest).month).toBe("2025-12");
    expect(body.months.find((m: { isLowest: boolean }) => m.isLowest).month).toBe("2025-01");
  });

  it("has no average, highest or lowest month for a future year", async () => {
    const { body } = await me.get("/stats/yearly?year=2027&today=2026-03-15");
    expect(body).toMatchObject({ monthsInPeriod: 0, monthlyAverage: null });
    expect(
      body.months.some((m: { isHighest: boolean; isLowest: boolean }) => m.isHighest || m.isLowest),
    ).toBe(false);
  });
});

describe("GET /api/stats/compare", () => {
  it("compares two months by category", async () => {
    const { body } = await me.get("/stats/compare?a=2026-02&b=2026-03");
    expect(body.a).toEqual({ month: "2026-02", total: "50.00" });
    expect(body.b).toEqual({ month: "2026-03", total: "1600.75" });
    expect(
      body.byCategory.map(
        (c: { categoryId: string; totalA: string; totalB: string; difference: string }) => [
          c.categoryId,
          Number(c.totalA),
          Number(c.totalB),
          Number(c.difference),
        ],
      ),
    ).toEqual([
      [C, 0, 1300.5, 1300.5],
      [T, 50, 300, 250],
      [F, 0, 0.25, 0.25],
    ]);
  });
});

describe("stats: validation, isolation and auth", () => {
  it.each([
    "/stats/monthly?month=2026-03",
    "/stats/monthly?month=2026-13&today=2026-03-15",
    "/stats/monthly?month=2026-03&today=2026-02-30",
    "/stats/weekly",
    "/stats/yearly?year=26&today=2026-03-15",
    "/stats/compare?a=2026-02",
  ])("rejects %s", async (path) => {
    const res = await me.get(path);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("never includes another user's expenses", async () => {
    const other = await createTestUser();
    const monthly = (await other.get("/stats/monthly?month=2026-03&today=2026-03-15")).body;
    expect(monthly).toMatchObject({ total: "0.00", byCategory: [], highestExpense: null });
    const compare = (await other.get("/stats/compare?a=2026-02&b=2026-03")).body;
    expect(compare.byCategory).toEqual([]);
  });

  it("requires a session", async () => {
    expect(
      (await anonymous().get("/api/stats/monthly?month=2026-03&today=2026-03-15")).status,
    ).toBe(401);
  });
});

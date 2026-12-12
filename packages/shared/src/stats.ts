import { z } from "zod";
import { isoDateSchema, yearMonthSchema, yearSchema } from "./dates.js";
import { expenseSchema } from "./expenses.js";

// Amounts, averages and percentages travel as exact decimal strings computed by Postgres
// (e.g. an average of "32.2580645161290323"). They're rounded only when displayed.
const decimal = z.string();

// "today" always comes from the client: the API never computes it (servers run in UTC).
export const monthlyStatsQuerySchema = z.object({ month: yearMonthSchema, today: isoDateSchema });
export const weeklyStatsQuerySchema = z.object({ month: yearMonthSchema });
export const yearlyStatsQuerySchema = z.object({ year: yearSchema, today: isoDateSchema });
export const compareStatsQuerySchema = z.object({ a: yearMonthSchema, b: yearMonthSchema });

export const categoryTotalSchema = z.object({
  categoryId: z.uuid(),
  name: z.string(),
  total: decimal,
  expenseCount: z.number().int(),
  percentage: decimal,
});

// GET /api/stats/monthly
export const monthlyStatsSchema = z.object({
  month: z.string(),
  total: decimal,
  expenseCount: z.number().int(),
  daysInPeriod: z.number().int(),
  // null when the period has no days yet (a future month).
  dailyAverage: decimal.nullable(),
  // Sorted by total, highest first: the first one is the top category.
  byCategory: z.array(categoryTotalSchema),
  highestExpense: expenseSchema.nullable(),
  // Every day of the month, including those with no expenses (total "0").
  days: z.array(z.object({ date: z.string(), total: decimal })),
});

// GET /api/stats/weekly: weeks clipped to the month (see docs/plan-v2.md, section 10).
export const weeklyStatsSchema = z.object({
  month: z.string(),
  weeks: z.array(
    z.object({
      start: z.string(),
      end: z.string(),
      dayCount: z.number().int(),
      total: decimal,
      expenseCount: z.number().int(),
      dailyAverage: decimal,
      isHighest: z.boolean(),
    }),
  ),
});

// GET /api/stats/yearly
export const yearlyStatsSchema = z.object({
  year: z.string(),
  total: decimal,
  monthsInPeriod: z.number().int(),
  monthlyAverage: decimal.nullable(),
  months: z.array(
    z.object({
      month: z.string(),
      total: decimal,
      expenseCount: z.number().int(),
      isHighest: z.boolean(),
      isLowest: z.boolean(),
    }),
  ),
  byCategory: z.array(categoryTotalSchema),
});

// GET /api/stats/compare
export const compareStatsSchema = z.object({
  a: z.object({ month: z.string(), total: decimal }),
  b: z.object({ month: z.string(), total: decimal }),
  // difference = totalB - totalA
  byCategory: z.array(
    z.object({
      categoryId: z.uuid(),
      name: z.string(),
      totalA: decimal,
      totalB: decimal,
      difference: decimal,
    }),
  ),
});

export type MonthlyStatsQuery = z.infer<typeof monthlyStatsQuerySchema>;
export type WeeklyStatsQuery = z.infer<typeof weeklyStatsQuerySchema>;
export type YearlyStatsQuery = z.infer<typeof yearlyStatsQuerySchema>;
export type CompareStatsQuery = z.infer<typeof compareStatsQuerySchema>;
export type CategoryTotal = z.infer<typeof categoryTotalSchema>;
export type MonthlyStats = z.infer<typeof monthlyStatsSchema>;
export type WeeklyStats = z.infer<typeof weeklyStatsSchema>;
export type YearlyStats = z.infer<typeof yearlyStatsSchema>;
export type CompareStats = z.infer<typeof compareStatsSchema>;

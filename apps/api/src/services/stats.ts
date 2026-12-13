import {
  daysInPeriod,
  monthRange,
  monthsInPeriod,
  WEEK_START,
  type CompareStatsQuery,
  type IsoDate,
  type MonthlyStatsQuery,
  type WeeklyStatsQuery,
  type YearlyStatsQuery,
} from "@expense-manager/shared";
import { and, asc, desc, eq, gte, lt, or, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { categories, expenses } from "../db/schema/index.js";

/*
 * Statistics are computed in Postgres (GROUP BY, window functions, generate_series), never by
 * loading every expense into JS. Each endpoint sends all its queries in one db.batch: a single
 * HTTP request to Neon, run in one transaction, so every query reads the same snapshot.
 *
 * Amounts, averages and percentages are cast to text: they leave Postgres as exact decimals and
 * are rounded only when displayed.
 */

const inRange = (userId: string, start: IsoDate, end: IsoDate) =>
  and(eq(expenses.userId, userId), gte(expenses.date, start), lt(expenses.date, end));

// Rows returned by db.execute inside a batch.
const rowsOf = <T>(result: unknown) => (result as { rows: T[] }).rows;

/** Total, count and share of each category in [start, end), highest total first. */
function categoryBreakdown(userId: string, start: IsoDate, end: IsoDate) {
  const total = sql`sum(${expenses.amount})`;
  return db
    .select({
      categoryId: categories.id,
      name: categories.name,
      total: sql<string>`${total}::text`,
      expenseCount: sql<number>`count(*)::int`,
      // Window function over the grouped rows: each category's total over the grand total.
      percentage: sql<string>`(${total} * 100 / sum(${total}) over ())::text`,
    })
    .from(expenses)
    .innerJoin(
      categories,
      and(eq(categories.id, expenses.categoryId), eq(categories.userId, expenses.userId)),
    )
    .where(inRange(userId, start, end))
    .groupBy(categories.id, categories.name)
    .orderBy(desc(total), asc(categories.name));
}

/** Total and count in [start, end), plus the average over `divisor` (days or months). */
function periodTotals(userId: string, start: IsoDate, end: IsoDate, divisor: number) {
  const total = sql`coalesce(sum(${expenses.amount}), 0.00)`;
  return db
    .select({
      total: sql<string>`${total}::text`,
      expenseCount: sql<number>`count(*)::int`,
      // A future period has no days or months yet: no average instead of dividing by zero.
      average: divisor > 0 ? sql<string>`(${total} / ${divisor}::int)::text` : sql<null>`null`,
    })
    .from(expenses)
    .where(inRange(userId, start, end));
}

export async function getMonthlyStats(userId: string, { month, today }: MonthlyStatsQuery) {
  const { start, end } = monthRange(month);
  const days = daysInPeriod(month, today);

  const [[totals], byCategory, [highestExpense], dayResult] = await db.batch([
    periodTotals(userId, start, end, days),
    categoryBreakdown(userId, start, end),
    db
      .select({
        id: expenses.id,
        description: expenses.description,
        amount: expenses.amount,
        date: expenses.date,
        categoryId: expenses.categoryId,
      })
      .from(expenses)
      .where(inRange(userId, start, end))
      .orderBy(desc(expenses.amount), desc(expenses.date))
      .limit(1),
    // Every day of the month, with or without expenses: generate_series + LEFT JOIN.
    db.execute(sql`
      select d::date::text as "date", coalesce(sum(e.amount), 0.00)::text as "total"
      from generate_series(${start}::date, ${end}::date - 1, interval '1 day') as d
      left join ${expenses} e on e.user_id = ${userId} and e.date = d::date
      group by d
      order by d
    `),
  ]);

  return {
    month,
    total: totals?.total ?? "0.00",
    expenseCount: totals?.expenseCount ?? 0,
    daysInPeriod: days,
    dailyAverage: totals?.average ?? null,
    byCategory,
    highestExpense: highestExpense ?? null,
    days: rowsOf<{ date: string; total: string }>(dayResult),
  };
}

export async function getWeeklyStats(userId: string, { month }: WeeklyStatsQuery) {
  const { start, end } = monthRange(month);

  // 1. days: every day of the month.
  // 2. weeks: groups the days by the start of their week (WEEK_START, using isodow). min/max
  //    of each group give the week clipped to the month, and count(*) its length.
  // 3. totals: LEFT JOIN so weeks with no expenses still appear, with total 0.
  // The highest week is chosen in SQL with row_number(); ties go to the earliest week.
  const [result] = await db.batch([
    db.execute(sql`
      with days as (
        select d::date as day
        from generate_series(${start}::date, ${end}::date - 1, interval '1 day') as d
      ),
      weeks as (
        select day - ((extract(isodow from day)::int - ${WEEK_START}::int + 7) % 7) as week_start,
               min(day) as first_day, max(day) as last_day, count(*)::int as day_count
        from days
        group by 1
      ),
      totals as (
        select w.first_day, w.last_day, w.day_count,
               coalesce(sum(e.amount), 0.00) as total, count(e.id)::int as expense_count
        from weeks w
        left join ${expenses} e
          on e.user_id = ${userId} and e.date between w.first_day and w.last_day
        group by w.first_day, w.last_day, w.day_count
      )
      select first_day::text as "start", last_day::text as "end", day_count as "dayCount",
             total::text as "total", expense_count as "expenseCount",
             (total / day_count)::text as "dailyAverage",
             (total > 0 and row_number() over (order by total desc, first_day) = 1) as "isHighest"
      from totals
      order by first_day
    `),
  ]);

  return {
    month,
    weeks: rowsOf<{
      start: string;
      end: string;
      dayCount: number;
      total: string;
      expenseCount: number;
      dailyAverage: string;
      isHighest: boolean;
    }>(result),
  };
}

export async function getYearlyStats(userId: string, { year, today }: YearlyStatsQuery) {
  const start = `${year}-01-01`;
  const end = `${Number(year) + 1}-01-01`;
  const months = monthsInPeriod(year, today);
  // The lowest month is chosen among complete months only: the month in progress would almost
  // always be the lowest just because it isn't over. The highest month can be the current one.
  const completeMonths = year === today.slice(0, 4) ? months - 1 : months;

  const [[totals], monthResult, byCategory] = await db.batch([
    periodTotals(userId, start, end, months),
    db.execute(sql`
      with months as (
        select m::date as month_start, row_number() over (order by m) as month_index
        from generate_series(${start}::date, ${start}::date + interval '11 months', interval '1 month') as m
      ),
      totals as (
        select mo.month_start, mo.month_index,
               coalesce(sum(e.amount), 0.00) as total, count(e.id)::int as expense_count
        from months mo
        left join ${expenses} e
          on e.user_id = ${userId}
         and e.date >= mo.month_start
         and e.date < (mo.month_start + interval '1 month')::date
        group by mo.month_start, mo.month_index
      ),
      highest as (
        select month_start from totals
        where month_index <= ${months}::int and total > 0
        order by total desc, month_start limit 1
      ),
      lowest as (
        select month_start from totals
        where month_index <= ${completeMonths}::int
          and (select sum(total) from totals) > 0
        order by total asc, month_start limit 1
      )
      select to_char(t.month_start, 'YYYY-MM') as "month", t.total::text as "total",
             t.expense_count as "expenseCount",
             exists (select 1 from highest h where h.month_start = t.month_start) as "isHighest",
             exists (select 1 from lowest l where l.month_start = t.month_start) as "isLowest"
      from totals t
      order by t.month_start
    `),
    categoryBreakdown(userId, start, end),
  ]);

  return {
    year,
    total: totals?.total ?? "0.00",
    monthsInPeriod: months,
    monthlyAverage: totals?.average ?? null,
    months: rowsOf<{
      month: string;
      total: string;
      expenseCount: number;
      isHighest: boolean;
      isLowest: boolean;
    }>(monthResult),
    byCategory,
  };
}

export async function getCompareStats(userId: string, { a, b }: CompareStatsQuery) {
  const rangeA = monthRange(a);
  const rangeB = monthRange(b);
  const inA = and(gte(expenses.date, rangeA.start), lt(expenses.date, rangeA.end));
  const inB = and(gte(expenses.date, rangeB.start), lt(expenses.date, rangeB.end));
  // FILTER (WHERE ...): two sums over different months in a single pass over the rows.
  const sumA = sql`coalesce(sum(${expenses.amount}) filter (where ${inA}), 0.00)`;
  const sumB = sql`coalesce(sum(${expenses.amount}) filter (where ${inB}), 0.00)`;
  const bothMonths = and(eq(expenses.userId, userId), or(inA, inB));

  const [[totals], byCategory] = await db.batch([
    db
      .select({ totalA: sql<string>`${sumA}::text`, totalB: sql<string>`${sumB}::text` })
      .from(expenses)
      .where(bothMonths),
    db
      .select({
        categoryId: categories.id,
        name: categories.name,
        totalA: sql<string>`${sumA}::text`,
        totalB: sql<string>`${sumB}::text`,
        difference: sql<string>`(${sumB} - ${sumA})::text`,
      })
      .from(expenses)
      .innerJoin(
        categories,
        and(eq(categories.id, expenses.categoryId), eq(categories.userId, expenses.userId)),
      )
      .where(bothMonths)
      .groupBy(categories.id, categories.name)
      .orderBy(desc(sql`greatest(${sumA}, ${sumB})`), asc(categories.name)),
  ]);

  return {
    a: { month: a, total: totals?.totalA ?? "0.00" },
    b: { month: b, total: totals?.totalB ?? "0.00" },
    byCategory,
  };
}

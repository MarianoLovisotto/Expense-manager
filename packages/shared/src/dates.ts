import { z } from "zod";

/**
 * Calendar-date utilities. Expense dates are "YYYY-MM-DD" strings end to end: they have no time
 * and no time zone, like a birthday. Never parse them with `new Date("YYYY-MM-DD")`: JS reads that
 * as UTC midnight, which in Buenos Aires is the previous day (the v1 bug). When date arithmetic is
 * needed, it's done with Date.UTC and read back with getUTC*, so both ends are in UTC and the
 * machine's time zone never comes into play. "YYYY-MM-DD" strings sort chronologically, so they
 * can be compared directly.
 */

export type IsoDate = string; // "YYYY-MM-DD"
export type YearMonth = string; // "YYYY-MM"

/**
 * First day of the week, using ISO numbering (1 = Monday ... 7 = Sunday), like Postgres
 * `isodow`. Monday is what CLDR defines for es-AR. The only place this is decided: the calendar
 * and the weekly stats both read it. See docs/plan-v2.md, section 10.
 */
export const WEEK_START = 1;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const YEAR_MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

const pad = (n: number, length = 2) => String(n).padStart(length, "0");

function isLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Days in a month; `month` is 1-12. */
export function daysInMonth(year: number, month: number) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function parseIsoDate(date: IsoDate) {
  const match = ISO_DATE_RE.exec(date);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function parseYearMonth(yearMonth: YearMonth) {
  const match = YEAR_MONTH_RE.exec(yearMonth);
  if (!match) throw new Error(`Invalid year-month: ${yearMonth}`);
  return { year: Number(match[1]), month: Number(match[2]) };
}

/** True for a well-formed date that exists ("2026-02-30" is false). */
export function isValidIsoDate(date: string) {
  const parts = parseIsoDate(date);
  if (!parts) return false;
  const { year, month, day } = parts;
  return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

// Validation messages are UI text, so they stay in Spanish.
export const isoDateSchema = z.string().refine(isValidIsoDate, "Ingresá una fecha válida");
export const yearMonthSchema = z.string().regex(YEAR_MONTH_RE, "Ingresá un mes válido");

/** Today's date in the time zone of whoever runs it. The API never calls this: "today" comes from the client. */
export function todayLocal(now = new Date()): IsoDate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function fromUtc(date: Date): IsoDate {
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function toUtc(date: IsoDate) {
  const parts = parseIsoDate(date);
  if (!parts || !isValidIsoDate(date)) throw new Error(`Invalid date: ${date}`);
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const utc = toUtc(date);
  utc.setUTCDate(utc.getUTCDate() + days);
  return fromUtc(utc);
}

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export function isoWeekday(date: IsoDate) {
  return toUtc(date).getUTCDay() || 7;
}

export function addMonths(yearMonth: YearMonth, months: number): YearMonth {
  const { year, month } = parseYearMonth(yearMonth);
  const index = year * 12 + (month - 1) + months;
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1)}`;
}

/**
 * Half-open range [start, end) of a month, for SQL filters: `date >= start AND date < end`.
 * An exclusive end avoids computing the last day of the month (28, 29, 30 or 31).
 */
export function monthRange(yearMonth: YearMonth): { start: IsoDate; end: IsoDate } {
  return { start: `${yearMonth}-01`, end: `${addMonths(yearMonth, 1)}-01` };
}

/**
 * Days of a month that count for averages: all of them for a past month, the days elapsed up to
 * `today` inclusive for the current month, and 0 for a future month. See docs/plan-v2.md,
 * section 10 ("Promedios: sobre días calendario").
 */
export function daysInPeriod(yearMonth: YearMonth, today: IsoDate) {
  const currentMonth = today.slice(0, 7);
  if (yearMonth < currentMonth) {
    const { year, month } = parseYearMonth(yearMonth);
    return daysInMonth(year, month);
  }
  return yearMonth === currentMonth ? Number(today.slice(8, 10)) : 0;
}

/** Same criterion for a year: 12, the months elapsed up to today's month, or 0. */
export function monthsInPeriod(year: string, today: IsoDate) {
  const currentYear = today.slice(0, 4);
  if (year < currentYear) return 12;
  return year === currentYear ? Number(today.slice(5, 7)) : 0;
}

export const yearSchema = z.string().regex(/^\d{4}$/, "Ingresá un año válido");

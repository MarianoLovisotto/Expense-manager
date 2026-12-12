import { WEEK_START, type IsoDate, type YearMonth } from "@expense-manager/shared";

// Display formatting for calendar dates. The Date objects here are built with Date.UTC and
// formatted with timeZone "UTC", so the user's time zone can never shift the day.

const toUtcDate = (date: IsoDate) => {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
};

const longDate = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const monthName = new Intl.DateTimeFormat("es-AR", { month: "long", timeZone: "UTC" });
const shortWeekday = new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: "UTC" });

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "2026-03-10" → "Martes, 10 de marzo" */
export function formatLongDate(date: IsoDate) {
  return capitalize(longDate.format(toUtcDate(date)));
}

/** Month names for a select, index 0 = January. */
export const MONTH_NAMES = Array.from({ length: 12 }, (_, i) =>
  capitalize(monthName.format(new Date(Date.UTC(2026, i, 1)))),
);

export function formatMonth(yearMonth: YearMonth) {
  return capitalize(monthName.format(toUtcDate(`${yearMonth}-01`)));
}

/** Weekday headers starting at WEEK_START: ["Lun", "Mar", ...]. */
export const WEEKDAY_LABELS = Array.from({ length: 7 }, (_, i) => {
  // 2026-01-05 is a Monday (ISO weekday 1).
  const date = new Date(Date.UTC(2026, 0, 5 + ((WEEK_START - 1 + i) % 7)));
  return capitalize(shortWeekday.format(date).replace(".", ""));
});

/** "2026-03" → "Marzo 2026" */
export function formatMonthYear(yearMonth: YearMonth) {
  return `${formatMonth(yearMonth)} ${yearMonth.slice(0, 4)}`;
}

const shortMonthName = new Intl.DateTimeFormat("es-AR", { month: "short", timeZone: "UTC" });

/** "2026-03" → "Mar" (chart axes) */
export function formatShortMonth(yearMonth: YearMonth) {
  return capitalize(shortMonthName.format(toUtcDate(`${yearMonth}-01`)).replace(".", ""));
}

import {
  daysInMonth,
  isoWeekday,
  WEEK_START,
  type IsoDate,
  type YearMonth,
} from "@expense-manager/shared";
import { formatLongDate, WEEKDAY_LABELS } from "../../lib/formatDates";

type MonthCalendarProps = {
  month: YearMonth;
  selectedDate: IsoDate;
  today: IsoDate;
  datesWithExpenses: Set<IsoDate>;
  onSelect: (date: IsoDate) => void;
};

export function MonthCalendar({
  month,
  selectedDate,
  today,
  datesWithExpenses,
  onSelect,
}: MonthCalendarProps) {
  const [year = 0, monthNumber = 0] = month.split("-").map(Number);
  const days = Array.from(
    { length: daysInMonth(year, monthNumber) },
    (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
  );
  // Empty cells before day 1, so it falls under its weekday. Depends only on WEEK_START.
  const leadingBlanks = (isoWeekday(`${month}-01`) - WEEK_START + 7) % 7;

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="py-1" aria-hidden="true">
            {label}
          </div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <div key={`blank-${i}`} />
        ))}
        {days.map((date) => {
          const isSelected = date === selectedDate;
          const isToday = date === today;
          const hasExpenses = datesWithExpenses.has(date);
          return (
            <button
              key={date}
              type="button"
              onClick={() => onSelect(date)}
              aria-label={`${formatLongDate(date)}${hasExpenses ? ", con gastos" : ""}`}
              aria-pressed={isSelected}
              aria-current={isToday ? "date" : undefined}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-lg text-sm transition ${
                isSelected
                  ? "bg-emerald-600 font-semibold text-white"
                  : `text-slate-800 hover:bg-slate-100 ${isToday ? "font-semibold ring-2 ring-emerald-600/40 ring-inset" : ""}`
              }`}
            >
              {Number(date.slice(8))}
              {hasExpenses && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-1.5 size-1.5 rounded-full ${isSelected ? "bg-white" : "bg-emerald-600"}`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

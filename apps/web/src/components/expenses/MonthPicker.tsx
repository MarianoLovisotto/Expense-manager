import { addMonths, type YearMonth } from "@expense-manager/shared";
import { MONTH_NAMES } from "../../lib/formatDates";
import { Button } from "../Button";

type MonthPickerProps = {
  month: YearMonth;
  currentYear: number;
  onChange: (month: YearMonth) => void;
};

const selectClass =
  "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-medium text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";

export function MonthPicker({ month, currentYear, onChange }: MonthPickerProps) {
  const [year = "", monthNumber = ""] = month.split("-");
  // Ten years back and one ahead, always including the year on screen.
  const years = new Set(Array.from({ length: 12 }, (_, i) => String(currentYear - 10 + i)));
  years.add(year);

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="ghost"
        onClick={() => onChange(addMonths(month, -1))}
        aria-label="Mes anterior"
      >
        ‹
      </Button>
      <select
        aria-label="Mes"
        value={monthNumber}
        onChange={(event) => onChange(`${year}-${event.target.value}`)}
        className={selectClass}
      >
        {MONTH_NAMES.map((name, i) => (
          <option key={name} value={String(i + 1).padStart(2, "0")}>
            {name}
          </option>
        ))}
      </select>
      <select
        aria-label="Año"
        value={year}
        onChange={(event) => onChange(`${event.target.value}-${monthNumber}`)}
        className={selectClass}
      >
        {[...years].sort().map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
      <Button
        variant="ghost"
        onClick={() => onChange(addMonths(month, 1))}
        aria-label="Mes siguiente"
      >
        ›
      </Button>
    </div>
  );
}

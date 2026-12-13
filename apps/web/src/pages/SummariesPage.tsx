import { addMonths, todayLocal } from "@expense-manager/shared";
import { Button } from "../components/Button";
import { MonthPicker } from "../components/expenses/MonthPicker";
import { CompareSummary } from "../components/summaries/CompareSummary";
import { WeeklySummary } from "../components/summaries/WeeklySummary";
import { YearlySummary } from "../components/summaries/YearlySummary";
import { isYear, isYearMonth, useUrlParam } from "../hooks/useUrlParam";

const VIEWS = [
  { id: "weekly", label: "Semanal" },
  { id: "yearly", label: "Anual" },
  { id: "compare", label: "Comparar meses" },
] as const;

const isView = (value: string) => VIEWS.some((view) => view.id === value);

export default function SummariesPage() {
  const today = todayLocal();
  const currentMonth = today.slice(0, 7);
  const currentYear = Number(today.slice(0, 4));

  // Every setting lives in the URL: /summaries?view=compare&a=2026-02&b=2026-03 can be shared.
  const [view, setView] = useUrlParam("view", "weekly", isView);
  const [month, setMonth] = useUrlParam("month", currentMonth, isYearMonth);
  const [year, setYear] = useUrlParam("year", String(currentYear), isYear);
  const [a, setA] = useUrlParam("a", addMonths(currentMonth, -1), isYearMonth);
  const [b, setB] = useUrlParam("b", currentMonth, isYearMonth);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-slate-900">Resúmenes</h1>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Tipo de resumen"
          className="flex gap-1 rounded-lg bg-slate-100 p-1"
        >
          {VIEWS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              onClick={() => setView(id)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                view === id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {view === "weekly" && (
          <MonthPicker month={month} currentYear={currentYear} onChange={setMonth} />
        )}
        {view === "yearly" && (
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              onClick={() => setYear(String(Number(year) - 1))}
              aria-label="Año anterior"
            >
              ‹
            </Button>
            <span className="min-w-12 text-center font-semibold text-slate-900 tabular-nums">
              {year}
            </span>
            <Button
              variant="ghost"
              onClick={() => setYear(String(Number(year) + 1))}
              aria-label="Año siguiente"
            >
              ›
            </Button>
          </div>
        )}
      </div>

      {view === "compare" && (
        <div className="flex flex-wrap gap-6">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">Mes A</span>
            <MonthPicker month={a} currentYear={currentYear} onChange={setA} />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">Mes B</span>
            <MonthPicker month={b} currentYear={currentYear} onChange={setB} />
          </div>
        </div>
      )}

      <div role="tabpanel">
        {view === "weekly" && <WeeklySummary month={month} />}
        {view === "yearly" && <YearlySummary year={year} />}
        {view === "compare" && <CompareSummary a={a} b={b} />}
      </div>
    </div>
  );
}

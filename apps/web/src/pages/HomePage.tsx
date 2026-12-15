import { isValidIsoDate, todayLocal, type IsoDate, type YearMonth } from "@expense-manager/shared";
import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { Button } from "../components/Button";
import { DayExpenses } from "../components/expenses/DayExpenses";
import { MonthCalendar } from "../components/expenses/MonthCalendar";
import { MonthPicker } from "../components/expenses/MonthPicker";
import { PendingRecurring } from "../components/recurring/PendingRecurring";
import { useCategories } from "../hooks/useCategories";
import { useCategoryRules, useMonthExpenses } from "../hooks/useExpenses";
import { apiErrorMessage } from "../lib/apiErrors";
import { formatMonth } from "../lib/formatDates";

export function HomePage() {
  // "Today" is decided here, in the browser, in the user's time zone. The API never computes it.
  const today = todayLocal();

  // The selected day lives in the URL (?date=2026-03-10): reloading or sharing the link keeps
  // it, and there's a single source of truth instead of state duplicated between components.
  const [searchParams, setSearchParams] = useSearchParams();
  const dateParam = searchParams.get("date");
  const selectedDate = dateParam && isValidIsoDate(dateParam) ? dateParam : today;
  const month: YearMonth = selectedDate.slice(0, 7);

  // replace: clicking days shouldn't fill the browser history.
  const selectDate = (date: IsoDate) =>
    setSearchParams(date === today ? {} : { date }, { replace: true });
  // Changing month selects today if it's in that month, or the 1st otherwise.
  const changeMonth = (newMonth: YearMonth) =>
    selectDate(newMonth === today.slice(0, 7) ? today : `${newMonth}-01`);

  const expensesQuery = useMonthExpenses(month);
  const categoriesQuery = useCategories();
  const rulesQuery = useCategoryRules();

  const monthExpenses = useMemo(() => expensesQuery.data ?? [], [expensesQuery.data]);
  const datesWithExpenses = useMemo(
    () => new Set(monthExpenses.map((expense) => expense.date)),
    [monthExpenses],
  );
  const dayExpenses = monthExpenses.filter((expense) => expense.date === selectedDate);

  const error = expensesQuery.error ?? categoriesQuery.error ?? rulesQuery.error;
  const categories = categoriesQuery.data;
  const rules = rulesQuery.data;

  return (
    <div className="flex flex-col gap-8">
      {/* Recurring expenses that arrived: above everything, since they need an action. */}
      {categories && <PendingRecurring today={today} categories={categories} />}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <section aria-label={`Calendario de ${formatMonth(month)}`} className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <MonthPicker
              month={month}
              currentYear={Number(today.slice(0, 4))}
              onChange={changeMonth}
            />
            {selectedDate !== today && (
              <Button variant="ghost" onClick={() => selectDate(today)}>
                Hoy
              </Button>
            )}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <MonthCalendar
              month={month}
              selectedDate={selectedDate}
              today={today}
              datesWithExpenses={datesWithExpenses}
              onSelect={selectDate}
            />
          </div>
        </section>

        {error ? (
          <p role="alert" className="text-red-700">
            {apiErrorMessage(error)}
          </p>
        ) : expensesQuery.isPending || !categories || !rules ? (
          <p className="text-slate-600">Cargando gastos…</p>
        ) : (
          <DayExpenses
            date={selectedDate}
            expenses={dayExpenses}
            categories={categories}
            rules={rules}
          />
        )}
      </div>
    </div>
  );
}

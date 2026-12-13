import { todayLocal } from "@expense-manager/shared";
import { useState } from "react";
import { AmountBarChart } from "../components/stats/AmountBarChart";
import { CategoryDonut } from "../components/stats/CategoryDonut";
import { ChartCard } from "../components/stats/ChartCard";
import { DayDetail } from "../components/stats/DayDetail";
import { StatTile } from "../components/stats/StatTile";
import { MonthPicker } from "../components/expenses/MonthPicker";
import { useCategories } from "../hooks/useCategories";
import { useMonthExpenses } from "../hooks/useExpenses";
import { useMonthlyStats } from "../hooks/useStats";
import { isYearMonth, useUrlParam } from "../hooks/useUrlParam";
import { apiErrorMessage } from "../lib/apiErrors";
import { formatPercent } from "../lib/chartTheme";
import { formatLongDate } from "../lib/formatDates";
import { formatAmount } from "../lib/money";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export default function StatisticsPage() {
  const today = todayLocal();
  const [month, setMonth] = useUrlParam("month", today.slice(0, 7), isYearMonth);
  const { data: stats, error, isPending } = useMonthlyStats(month);
  // The day breakdown reuses the home page's month query (same cache key): no new endpoint,
  // and no request at all if the month was already loaded.
  const { data: monthExpenses } = useMonthExpenses(month);
  const { data: categories } = useCategories();
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  // A day from another month (after changing month) counts as no selection.
  const activeDay = selectedDay?.startsWith(month) ? selectedDay : null;

  const top = stats?.byCategory[0];
  const highest = stats?.highestExpense;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Estadísticas</h1>
        <MonthPicker month={month} currentYear={Number(today.slice(0, 4))} onChange={setMonth} />
      </div>

      {error ? (
        <p role="alert" className="text-red-700">
          {apiErrorMessage(error)}
        </p>
      ) : isPending ? (
        <p className="text-slate-600">Cargando estadísticas…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile
              label="Total del mes"
              value={formatAmount(stats.total)}
              detail={plural(stats.expenseCount, "gasto", "gastos")}
            />
            <StatTile
              label="Promedio diario"
              value={stats.dailyAverage ? formatAmount(stats.dailyAverage) : "—"}
              detail={
                stats.daysInPeriod > 0
                  ? `Sobre ${plural(stats.daysInPeriod, "día", "días")}`
                  : "El mes todavía no empezó"
              }
            />
            <StatTile
              label="Categoría principal"
              value={top?.name ?? "—"}
              detail={top ? formatPercent(top.percentage) : undefined}
            />
            <StatTile
              label="Gasto más alto"
              value={highest ? formatAmount(highest.amount) : "—"}
              detail={
                highest ? `${highest.description} · ${formatLongDate(highest.date)}` : undefined
              }
            />
          </div>

          <ChartCard title="Gastos por día">
            <AmountBarChart
              tableCaption="Total gastado por día"
              selectedKey={activeDay}
              onSelect={(day) => setSelectedDay(day === activeDay ? null : day)}
              data={stats.days.map((day) => ({
                key: day.date,
                label: String(Number(day.date.slice(8))),
                tooltipLabel: formatLongDate(day.date),
                amount: day.total,
              }))}
            />
            {activeDay && monthExpenses && categories && (
              <DayDetail
                date={activeDay}
                expenses={monthExpenses.filter((expense) => expense.date === activeDay)}
                categories={categories}
                onClose={() => setSelectedDay(null)}
              />
            )}
          </ChartCard>

          <ChartCard title="Por categoría">
            <CategoryDonut breakdown={stats.byCategory} categories={categories ?? []} />
          </ChartCard>
        </>
      )}
    </div>
  );
}

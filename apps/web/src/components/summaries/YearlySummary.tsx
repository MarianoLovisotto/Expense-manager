import { useCategories } from "../../hooks/useCategories";
import { useYearlyStats } from "../../hooks/useStats";
import { apiErrorMessage } from "../../lib/apiErrors";
import { formatMonth, formatShortMonth } from "../../lib/formatDates";
import { formatAmount } from "../../lib/money";
import { AmountBarChart } from "../stats/AmountBarChart";
import { CategoryDonut } from "../stats/CategoryDonut";
import { ChartCard } from "../stats/ChartCard";
import { StatTile } from "../stats/StatTile";

export function YearlySummary({ year }: { year: string }) {
  const { data: stats, error, isPending } = useYearlyStats(year);
  const { data: categories } = useCategories();

  if (error)
    return (
      <p role="alert" className="text-red-700">
        {apiErrorMessage(error)}
      </p>
    );
  if (isPending) return <p className="text-slate-600">Cargando resumen…</p>;

  const highest = stats.months.find((m) => m.isHighest);
  const lowest = stats.months.find((m) => m.isLowest);
  const months = stats.monthsInPeriod;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Total del año" value={formatAmount(stats.total)} />
        <StatTile
          label="Promedio mensual"
          value={stats.monthlyAverage ? formatAmount(stats.monthlyAverage) : "—"}
          detail={
            months > 0
              ? `Sobre ${months} ${months === 1 ? "mes" : "meses"}`
              : "El año todavía no empezó"
          }
        />
        <StatTile
          label="Mes más alto"
          value={highest ? formatMonth(highest.month) : "—"}
          detail={highest ? formatAmount(highest.total) : undefined}
        />
        <StatTile
          label="Mes más bajo"
          value={lowest ? formatMonth(lowest.month) : "—"}
          detail={lowest ? `${formatAmount(lowest.total)} · entre meses completos` : undefined}
        />
      </div>

      <ChartCard title="Total por mes">
        <AmountBarChart
          tableCaption="Total gastado por mes"
          data={stats.months.map((m) => ({
            key: m.month,
            label: formatShortMonth(m.month),
            tooltipLabel: formatMonth(m.month),
            amount: m.total,
            highlighted: m.isHighest,
          }))}
        />
      </ChartCard>

      <ChartCard title="Por categoría">
        <CategoryDonut breakdown={stats.byCategory} categories={categories ?? []} />
      </ChartCard>
    </div>
  );
}

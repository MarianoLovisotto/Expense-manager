import type { YearMonth } from "@expense-manager/shared";
import { useWeeklyStats } from "../../hooks/useStats";
import { apiErrorMessage } from "../../lib/apiErrors";
import { formatLongDate, formatMonth } from "../../lib/formatDates";
import { formatAmount } from "../../lib/money";
import { AmountBarChart } from "../stats/AmountBarChart";
import { ChartCard } from "../stats/ChartCard";

const day = (date: string) => Number(date.slice(8));

export function WeeklySummary({ month }: { month: YearMonth }) {
  const { data: stats, error, isPending } = useWeeklyStats(month);

  if (error)
    return (
      <p role="alert" className="text-red-700">
        {apiErrorMessage(error)}
      </p>
    );
  if (isPending) return <p className="text-slate-600">Cargando resumen…</p>;

  const monthName = formatMonth(month).toLowerCase();
  const rangeLabel = (start: string, end: string) =>
    start === end ? String(day(start)) : `${day(start)}–${day(end)}`;
  const longRange = (start: string, end: string) =>
    start === end ? formatLongDate(start) : `Del ${day(start)} al ${day(end)} de ${monthName}`;

  return (
    <div className="flex flex-col gap-6">
      <ChartCard title="Total por semana">
        <AmountBarChart
          tableCaption="Total gastado por semana"
          data={stats.weeks.map((week) => ({
            key: week.start,
            label: rangeLabel(week.start, week.end),
            tooltipLabel: longRange(week.start, week.end),
            amount: week.total,
            highlighted: week.isHighest,
          }))}
        />
      </ChartCard>

      <ChartCard title="Detalle">
        <p className="mb-3 text-sm text-slate-600">
          Las semanas van de lunes a domingo y se recortan en los bordes del mes. El promedio diario
          permite comparar semanas de distinto largo.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-600">
                <th scope="col" className="py-2 font-medium">
                  Semana
                </th>
                <th scope="col" className="py-2 pl-4 text-right font-medium">
                  Días
                </th>
                <th scope="col" className="py-2 pl-4 text-right font-medium">
                  Total
                </th>
                <th scope="col" className="py-2 pl-4 text-right font-medium">
                  Promedio diario
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.weeks.map((week) => (
                <tr key={week.start}>
                  <th scope="row" className="py-2 text-left font-normal text-slate-900">
                    {longRange(week.start, week.end)}
                    {week.isHighest && (
                      <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800">
                        Más alta
                      </span>
                    )}
                  </th>
                  <td className="py-2 pl-4 text-right whitespace-nowrap text-slate-600 tabular-nums">
                    {week.dayCount}
                  </td>
                  <td className="py-2 pl-4 text-right whitespace-nowrap text-slate-900 tabular-nums">
                    {formatAmount(week.total)}
                  </td>
                  <td className="py-2 pl-4 text-right whitespace-nowrap text-slate-600 tabular-nums">
                    {formatAmount(week.dailyAverage)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}

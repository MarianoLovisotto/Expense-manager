import type { YearMonth } from "@expense-manager/shared";
import { useCompareStats } from "../../hooks/useStats";
import { apiErrorMessage } from "../../lib/apiErrors";
import { formatMonthYear } from "../../lib/formatDates";
import { formatAmount, formatSignedAmount, subtractAmounts } from "../../lib/money";
import { ChartCard } from "../stats/ChartCard";
import { CompareBarChart } from "../stats/CompareBarChart";
import { StatTile } from "../stats/StatTile";

export function CompareSummary({ a, b }: { a: YearMonth; b: YearMonth }) {
  const { data: stats, error, isPending } = useCompareStats(a, b);

  if (error)
    return (
      <p role="alert" className="text-red-700">
        {apiErrorMessage(error)}
      </p>
    );
  if (isPending) return <p className="text-slate-600">Cargando comparación…</p>;

  const labelA = formatMonthYear(stats.a.month);
  const labelB = formatMonthYear(stats.b.month);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile label={labelA} value={formatAmount(stats.a.total)} />
        <StatTile label={labelB} value={formatAmount(stats.b.total)} />
        <StatTile
          label="Diferencia"
          value={formatSignedAmount(subtractAmounts(stats.b.total, stats.a.total))}
          detail={`${labelB} respecto de ${labelA}`}
        />
      </div>

      {stats.byCategory.length === 0 ? (
        <p className="text-sm text-slate-500">No hay gastos en ninguno de los dos meses.</p>
      ) : (
        <ChartCard title="Por categoría">
          <CompareBarChart stats={stats} />
          {/* Table view: required because the orange series is below 3:1 contrast on white. */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-600">
                  <th scope="col" className="py-2 font-medium">
                    Categoría
                  </th>
                  <th scope="col" className="py-2 pl-4 text-right font-medium">
                    {labelA}
                  </th>
                  <th scope="col" className="py-2 pl-4 text-right font-medium">
                    {labelB}
                  </th>
                  <th scope="col" className="py-2 pl-4 text-right font-medium">
                    Diferencia
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.byCategory.map((row) => (
                  <tr key={row.categoryId}>
                    <th scope="row" className="py-2 text-left font-normal text-slate-900">
                      {row.name}
                    </th>
                    <td className="py-2 pl-4 text-right whitespace-nowrap text-slate-600 tabular-nums">
                      {formatAmount(row.totalA)}
                    </td>
                    <td className="py-2 pl-4 text-right whitespace-nowrap text-slate-600 tabular-nums">
                      {formatAmount(row.totalB)}
                    </td>
                    <td className="py-2 pl-4 text-right whitespace-nowrap text-slate-900 tabular-nums">
                      {formatSignedAmount(row.difference)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      )}
    </div>
  );
}

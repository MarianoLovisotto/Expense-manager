import type { CompareStats } from "@expense-manager/shared";
import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from "recharts";
import { CHART_COLORS } from "../../lib/chartTheme";
import { formatMonthYear } from "../../lib/formatDates";
import { formatAmount } from "../../lib/money";
import { ResponsiveChart } from "./ResponsiveChart";
import { useChartLayout } from "./useChartLayout";

type Row = CompareStats["byCategory"][number];

/**
 * Grouped bars: one pair per category, month A in blue and month B in orange (slots 1 and 2 of
 * the validated palette). Always with a legend, so identity never depends on color alone.
 */
export function CompareBarChart({ stats }: { stats: CompareStats }) {
  const labelA = formatMonthYear(stats.a.month);
  const labelB = formatMonthYear(stats.b.month);
  const layout = useChartLayout();
  const data = stats.byCategory.map((row) => ({
    ...row,
    valueA: Number(row.totalA),
    valueB: Number(row.totalB),
  }));

  return (
    <ResponsiveChart height={280}>
      <BarChart data={data} margin={layout.margin} barGap={2}>
        <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} />
        <XAxis
          dataKey="name"
          tickLine={false}
          axisLine={false}
          tick={{ fill: CHART_COLORS.axis, fontSize: layout.fontSize }}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tick={{ fill: CHART_COLORS.axis, fontSize: layout.fontSize }}
          tickFormatter={layout.formatYAxis}
          width={layout.yAxisWidth}
        />
        <Tooltip
          cursor={{ fill: "rgba(148, 163, 184, 0.15)" }}
          content={({ active, payload }) => {
            const row = payload?.[0]?.payload as Row | undefined;
            if (!active || !row) return null;
            return (
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm">
                <p className="font-medium text-slate-900">{row.name}</p>
                <p className="text-slate-600 tabular-nums">
                  {labelA}: {formatAmount(row.totalA)}
                </p>
                <p className="text-slate-600 tabular-nums">
                  {labelB}: {formatAmount(row.totalB)}
                </p>
              </div>
            );
          }}
        />
        {/* Recharts sorts legend items alphabetically by default, which would put "Noviembre"
            before "Octubre" whatever their order. Sorting by dataKey keeps month A first. */}
        <Legend itemSorter="dataKey" wrapperStyle={{ fontSize: 13, color: "#334155" }} />
        <Bar
          dataKey="valueA"
          name={labelA}
          fill={CHART_COLORS.primary}
          radius={[4, 4, 0, 0]}
          maxBarSize={32}
        />
        <Bar
          dataKey="valueB"
          name={labelB}
          fill={CHART_COLORS.secondary}
          radius={[4, 4, 0, 0]}
          maxBarSize={32}
        />
      </BarChart>
    </ResponsiveChart>
  );
}

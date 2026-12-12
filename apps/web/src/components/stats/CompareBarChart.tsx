import type { CompareStats } from "@expense-manager/shared";
import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from "recharts";
import { CHART_COLORS, formatCompactAmount } from "../../lib/chartTheme";
import { formatMonthYear } from "../../lib/formatDates";
import { formatAmount } from "../../lib/money";
import { ResponsiveChart } from "./ResponsiveChart";

type Row = CompareStats["byCategory"][number];

/**
 * Grouped bars: one pair per category, month A in blue and month B in orange (slots 1 and 2 of
 * the validated palette). Always with a legend, so identity never depends on color alone.
 */
export function CompareBarChart({ stats }: { stats: CompareStats }) {
  const labelA = formatMonthYear(stats.a.month);
  const labelB = formatMonthYear(stats.b.month);
  const data = stats.byCategory.map((row) => ({
    ...row,
    valueA: Number(row.totalA),
    valueB: Number(row.totalB),
  }));

  return (
    <ResponsiveChart height={280}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }} barGap={2}>
        <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} />
        <XAxis
          dataKey="name"
          tickLine={false}
          axisLine={false}
          tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tick={{ fill: CHART_COLORS.axis, fontSize: 12 }}
          tickFormatter={formatCompactAmount}
          width={72}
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
        <Legend wrapperStyle={{ fontSize: 13, color: "#334155" }} />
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

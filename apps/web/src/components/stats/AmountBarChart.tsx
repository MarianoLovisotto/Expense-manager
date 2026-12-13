import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from "recharts";
import { CHART_COLORS } from "../../lib/chartTheme";
import { formatAmount } from "../../lib/money";
import { ResponsiveChart } from "./ResponsiveChart";
import { useChartLayout } from "./useChartLayout";

export type AmountBar = {
  key: string;
  label: string; // axis label ("1", "ene", "2–8")
  tooltipLabel: string; // full label ("Domingo, 1 de marzo")
  amount: string; // exact amount from the API
  highlighted?: boolean;
};

type AmountBarChartProps = {
  data: AmountBar[];
  height?: number;
  tableCaption: string;
  // Optional: clicking a bar (or "Ver detalle" in the table) selects it.
  selectedKey?: string | null;
  onSelect?: (key: string) => void;
};

/**
 * Single-series bar chart of amounts. Recharts needs numbers to compute bar heights, so the
 * amount is converted to a number only for the geometry; the tooltip and the table show the
 * exact string from the API.
 */
export function AmountBarChart({
  data,
  height = 240,
  tableCaption,
  selectedKey,
  onSelect,
}: AmountBarChartProps) {
  const layout = useChartLayout();
  const chartData = data.map((bar) => ({ ...bar, value: Number(bar.amount) }));

  return (
    <div>
      <ResponsiveChart height={height}>
        <BarChart data={chartData} margin={layout.margin}>
          <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: CHART_COLORS.axis, fontSize: layout.fontSize }}
            interval="preserveStartEnd"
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
              const bar = payload?.[0]?.payload as AmountBar | undefined;
              if (!active || !bar) return null;
              return (
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm">
                  <p className="text-slate-600">{bar.tooltipLabel}</p>
                  <p className="font-semibold text-slate-900 tabular-nums">
                    {formatAmount(bar.amount)}
                  </p>
                  {onSelect && Number(bar.amount) > 0 && (
                    <p className="mt-1 text-xs text-slate-500">Hacé clic para ver el detalle</p>
                  )}
                </div>
              );
            }}
          />
          <Bar
            dataKey="value"
            radius={[4, 4, 0, 0]}
            maxBarSize={40}
            cursor={onSelect ? "pointer" : undefined}
            onClick={(entry) => {
              const bar = (entry as { payload?: AmountBar }).payload;
              if (bar && onSelect) onSelect(bar.key);
            }}
          >
            {chartData.map((bar) => (
              <Cell
                key={bar.key}
                fill={
                  bar.highlighted || bar.key === selectedKey
                    ? CHART_COLORS.emphasis
                    : CHART_COLORS.primary
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveChart>
      {/* The same data as a table: for screen readers and for reading exact values. */}
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-slate-600 hover:text-slate-900">Ver tabla</summary>
        <table className="mt-2 w-full">
          <caption className="sr-only">{tableCaption}</caption>
          <tbody className="divide-y divide-slate-100">
            {data.map((bar) => (
              <tr key={bar.key}>
                <th scope="row" className="py-1 text-left font-normal text-slate-600">
                  {bar.tooltipLabel}
                </th>
                <td className="py-1 pl-4 text-right whitespace-nowrap text-slate-900 tabular-nums">
                  {formatAmount(bar.amount)}
                </td>
                {onSelect && (
                  <td className="w-24 py-1 pl-4 text-right whitespace-nowrap">
                    {Number(bar.amount) > 0 && (
                      <button
                        type="button"
                        onClick={() => onSelect(bar.key)}
                        className="text-emerald-700 hover:underline"
                      >
                        Ver detalle
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

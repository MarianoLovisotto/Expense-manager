import type { Category, CategoryTotal } from "@expense-manager/shared";
import { Cell, Pie, PieChart, Tooltip } from "recharts";
import { formatPercent } from "../../lib/chartTheme";
import { formatAmount } from "../../lib/money";
import { ResponsiveChart } from "./ResponsiveChart";
import { buildSlices, type Slice } from "./categorySlices";

// Slices smaller than this get no label on the chart (they'd overlap); the legend has them all.
const MIN_LABELED_PERCENT = 5;

type CategoryDonutProps = { breakdown: CategoryTotal[]; categories: Category[] };

export function CategoryDonut({ breakdown, categories }: CategoryDonutProps) {
  if (breakdown.length === 0) {
    return <p className="text-sm text-slate-500">Sin gastos en este período.</p>;
  }
  const slices = buildSlices(breakdown, categories);
  const data = slices.map((slice) => ({ ...slice, value: Number(slice.total) }));

  return (
    <div className="grid items-center gap-6 md:grid-cols-2">
      <ResponsiveChart height={260}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="55%"
            outerRadius="80%"
            // 2px surface gap between slices: separation that doesn't depend on color.
            stroke="#ffffff"
            strokeWidth={2}
            isAnimationActive={false}
            labelLine={false}
            label={({ x, y, payload, textAnchor }) => {
              const slice = payload as Slice;
              if (Number(slice.percentage) < MIN_LABELED_PERCENT) return null;
              return (
                <text
                  x={x}
                  y={y}
                  textAnchor={textAnchor}
                  dominantBaseline="central"
                  fill="#334155"
                  fontSize={12}
                >
                  {formatPercent(slice.percentage)}
                </text>
              );
            }}
          >
            {data.map((slice) => (
              <Cell key={slice.key} fill={slice.color} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) => {
              const slice = payload?.[0]?.payload as Slice | undefined;
              if (!active || !slice) return null;
              return (
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm">
                  <p className="font-medium text-slate-900">{slice.name}</p>
                  <p className="text-slate-600 tabular-nums">
                    {formatAmount(slice.total)} · {formatPercent(slice.percentage)}
                  </p>
                  {slice.grouped.length > 0 && (
                    <ul className="mt-1 border-t border-slate-100 pt-1">
                      {slice.grouped.map((c) => (
                        <li
                          key={c.categoryId}
                          className="flex justify-between gap-4 text-slate-600 tabular-nums"
                        >
                          <span>{c.name}</span>
                          <span>{formatAmount(c.total)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            }}
          />
        </PieChart>
      </ResponsiveChart>

      {/* Legend: the main way to identify each slice, with every value as text. It also lists
          the categories inside "Otras", since touch screens have no hover. */}
      <ul className="flex flex-col gap-2 text-sm">
        {slices.map((slice) => (
          <li key={slice.key}>
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-sm"
                style={{ backgroundColor: slice.color }}
              />
              <span className="min-w-0 flex-1 truncate font-medium text-slate-900">
                {slice.name}
              </span>
              <span className="shrink-0 text-slate-600 tabular-nums">
                {formatAmount(slice.total)} · {formatPercent(slice.percentage)}
              </span>
            </div>
            {slice.grouped.length > 0 && (
              <ul className="mt-1 ml-5 flex flex-col gap-0.5 text-slate-500">
                {slice.grouped.map((c) => (
                  <li key={c.categoryId} className="flex justify-between gap-4 tabular-nums">
                    <span className="truncate">{c.name}</span>
                    <span className="shrink-0">
                      {formatAmount(c.total)} · {formatPercent(c.percentage)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

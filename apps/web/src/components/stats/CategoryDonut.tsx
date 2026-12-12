import type { Category, CategoryTotal } from "@expense-manager/shared";
import { Cell, Pie, PieChart, Tooltip } from "recharts";
import { CATEGORY_COLORS, OTHER_CATEGORIES_COLOR, formatPercent } from "../../lib/chartTheme";
import { formatAmount, sumAmounts } from "../../lib/money";
import { ResponsiveChart } from "./ResponsiveChart";

const MAX_SLICES = 5;
// Slices smaller than this get no label on the chart (they'd overlap); the legend has them all.
const MIN_LABELED_PERCENT = 5;

type Slice = {
  key: string;
  name: string;
  total: string;
  percentage: string;
  color: string;
  grouped: CategoryTotal[]; // only for "Otras"
};

/**
 * Color follows the category, not its rank: each category gets a palette slot from its position
 * in the user's category list (stable, ordered by id), so "Comida" keeps its color every month.
 * Categories without a slot (beyond the 8th) are grouped into "Otras" with the top-5 overflow.
 */
function buildSlices(breakdown: CategoryTotal[], categories: Category[]): Slice[] {
  const colorOf = new Map(
    categories.slice(0, CATEGORY_COLORS.length).map((c, i) => [c.id, CATEGORY_COLORS[i]!]),
  );
  const visible: Slice[] = [];
  const rest: CategoryTotal[] = [];
  for (const category of breakdown) {
    const color = colorOf.get(category.categoryId);
    if (visible.length < MAX_SLICES && color)
      visible.push({ ...category, key: category.categoryId, color, grouped: [] });
    else rest.push(category);
  }

  // "Otras" holding a single category says nothing: show that category instead, if it has a color.
  const [onlyRest] = rest;
  const onlyRestColor = onlyRest && colorOf.get(onlyRest.categoryId);
  if (rest.length === 1 && onlyRest && onlyRestColor) {
    return [
      ...visible,
      { ...onlyRest, key: onlyRest.categoryId, color: onlyRestColor, grouped: [] },
    ];
  }
  if (rest.length === 0) return visible;

  return [
    ...visible,
    {
      key: "others",
      name: "Otras",
      total: sumAmounts(rest.map((c) => c.total)),
      // Display only: the exact percentages are added as numbers just to show a rounded value.
      percentage: String(rest.reduce((sum, c) => sum + Number(c.percentage), 0)),
      color: OTHER_CATEGORIES_COLOR,
      grouped: rest,
    },
  ];
}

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

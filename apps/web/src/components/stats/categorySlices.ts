import type { Category, CategoryTotal } from "@expense-manager/shared";
import { CATEGORY_COLORS, OTHER_CATEGORIES_COLOR } from "../../lib/chartTheme";
import { sumAmounts } from "../../lib/money";

export const MAX_SLICES = 5;

export type Slice = {
  key: string;
  name: string;
  total: string;
  percentage: string;
  color: string;
  grouped: CategoryTotal[]; // only for "Otras"
};

/**
 * Builds the donut slices from the month's breakdown (sorted by total, largest first).
 *
 * Which categories get their own slice depends only on the amounts: the 5 largest, and the rest
 * grouped into "Otras". Color is assigned afterwards and can never push a category out.
 *
 * Color follows the category, not its rank: each of the user's first 8 categories (ordered by
 * id, so the order is stable) owns a palette slot, and "Comida" keeps its color every month.
 * A category beyond the 8th takes the first slot no visible slice is using. There is always one:
 * the palette has 8 colors and the donut at most 6 slices.
 */
export function buildSlices(breakdown: CategoryTotal[], categories: Category[]): Slice[] {
  let shown = breakdown.slice(0, MAX_SLICES);
  let rest = breakdown.slice(MAX_SLICES);
  // "Otras" holding a single category says nothing: show that category instead.
  if (rest.length === 1) {
    shown = breakdown;
    rest = [];
  }

  const ownColor = new Map(
    categories.slice(0, CATEGORY_COLORS.length).map((c, i) => [c.id, CATEGORY_COLORS[i]!]),
  );
  const taken = new Set(shown.map((c) => ownColor.get(c.categoryId)));
  const free = CATEGORY_COLORS.filter((color) => !taken.has(color));

  const slices: Slice[] = shown.map((category) => ({
    ...category,
    key: category.categoryId,
    color: ownColor.get(category.categoryId) ?? free.shift() ?? OTHER_CATEGORIES_COLOR,
    grouped: [],
  }));
  if (rest.length === 0) return slices;

  return [
    ...slices,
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

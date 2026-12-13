// Chart colors from the validated data-viz palette (categorical slots 1 and 2, light mode).
// Checked with the palette validator: CVD-safe for adjacent pairs. Orange sits slightly below
// 3:1 contrast on white, so every chart that uses it also offers a table.
export const CHART_COLORS = {
  primary: "#257de0", // series 1 (blue)
  secondary: "#f47230", // series 2 (orange)
  emphasis: "#1757ac", // darker step of the same blue, to highlight one bar
  grid: "#e2e8f0", // slate-200: recessive grid
  axis: "#64748b", // slate-500: axis labels
};

/**
 * Category colors: the 8 slots of the validated categorical palette, in its order (blue, orange,
 * aqua, yellow, magenta, green, violet, red). No set of more than 3 colors stays distinguishable
 * for colorblind users across ALL pairs (and in a pie any slice can sit next to any other), so
 * color is never the only cue: slices carry percentage labels, are separated by gaps, and the
 * legend lists every value as text.
 */
export const CATEGORY_COLORS = [
  "#257de0",
  "#f47230",
  "#00b894",
  "#f2a600",
  "#ee7fac",
  "#008a17",
  "#6a4ce2",
  "#ec4647",
];
export const OTHER_CATEGORIES_COLOR = "#94a3b8"; // slate-400: neutral, for "Otras"

const percentFormat = new Intl.NumberFormat("es-AR", {
  style: "unit",
  unit: "percent",
  maximumFractionDigits: 1,
});
const compactCurrency = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

/** "81.2431672653443698" → "81,2 %". Rounded only here, when displayed. */
export function formatPercent(percentage: string) {
  return percentFormat.format(percentage as `${number}`);
}

/** Axis ticks: 150000 → "$ 150 mil". */
export function formatCompactAmount(value: number) {
  return compactCurrency.format(value);
}

const compactNumber = new Intl.NumberFormat("es-AR", {
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

/** Axis ticks on phones, where width is scarce: 150000 → "150 k" (tooltips keep the "$"). */
export function formatCompactNumber(value: number) {
  return compactNumber.format(value);
}

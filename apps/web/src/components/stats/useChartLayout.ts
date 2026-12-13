import { useIsNarrowScreen } from "../../hooks/useMediaQuery";
import { formatCompactAmount, formatCompactNumber } from "../../lib/chartTheme";

/**
 * Axis and margin sizes for cartesian charts. On a phone every pixel taken by the Y axis is
 * taken from the bars: the axis drops the "$" and shrinks from 72px to 40px, which leaves about
 * 40% more width for the plot. Exact amounts stay available in the tooltip and the table.
 */
export function useChartLayout() {
  const narrow = useIsNarrowScreen();
  return narrow
    ? {
        margin: { top: 8, right: 4, bottom: 0, left: 0 },
        yAxisWidth: 40,
        fontSize: 11,
        formatYAxis: formatCompactNumber,
      }
    : {
        margin: { top: 8, right: 8, bottom: 0, left: 8 },
        yAxisWidth: 72,
        fontSize: 12,
        formatYAxis: formatCompactAmount,
      };
}

import type { CompareStats } from "@expense-manager/shared";
import { render } from "@testing-library/react";
import { cloneElement, type ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { CompareBarChart } from "./CompareBarChart";

// jsdom has no layout, so a responsive container measures 0 and draws nothing:
// render the chart at a fixed size instead.
vi.mock("./ResponsiveChart", () => ({
  ResponsiveChart: ({ height, children }: { height: number; children: ReactElement }) =>
    cloneElement(children as ReactElement<{ width: number; height: number }>, {
      width: 600,
      height,
    }),
}));

const stats: CompareStats = {
  a: { month: "2026-10", total: "300.00" },
  b: { month: "2026-11", total: "200.00" },
  byCategory: [
    {
      categoryId: "00000000-0000-7000-8000-000000000001",
      name: "Comida",
      totalA: "300.00",
      totalB: "200.00",
      difference: "-100.00",
    },
  ],
};

describe("CompareBarChart", () => {
  it("lists month A first in the legend, even when its name sorts after month B's", () => {
    const { container } = render(<CompareBarChart stats={stats} />);
    const legend = [...container.querySelectorAll(".recharts-legend-item-text")].map(
      (item) => item.textContent,
    );

    // "Octubre" (A) comes after "Noviembre" (B) alphabetically.
    expect(legend).toEqual(["Octubre 2026", "Noviembre 2026"]);
  });
});

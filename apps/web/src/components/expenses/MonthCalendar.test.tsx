import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MonthCalendar } from "./MonthCalendar";

function renderCalendar(month: string, onSelect = vi.fn()) {
  const view = render(
    <MonthCalendar
      month={month}
      selectedDate="2026-03-10"
      today="2026-03-15"
      datesWithExpenses={new Set(["2026-03-02"])}
      onSelect={onSelect}
    />,
  );
  const [header, days] = view.container.querySelectorAll(".grid");
  return { header: header!, days: days!, onSelect };
}

// Empty cells before the button for day 1.
const leadingBlanks = (days: Element) =>
  [...days.children].findIndex((cell) => cell.tagName === "BUTTON");

describe("MonthCalendar", () => {
  it("starts the week on Monday (WEEK_START)", () => {
    const { header } = renderCalendar("2026-03");
    const labels = [...header.children].map((cell) => cell.textContent);
    expect(labels).toEqual(["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]);
  });

  it("places day 1 under its weekday", () => {
    // March 2026 starts on a Sunday: six blanks. June 2026 starts on a Monday: none.
    expect(leadingBlanks(renderCalendar("2026-03").days)).toBe(6);
    expect(leadingBlanks(renderCalendar("2026-06").days)).toBe(0);
  });

  it("renders one button per day, with accessible states", () => {
    renderCalendar("2026-03");
    expect(screen.getAllByRole("button")).toHaveLength(31);
    expect(screen.getByRole("button", { name: "Martes, 10 de marzo" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Domingo, 15 de marzo" })).toHaveAttribute(
      "aria-current",
      "date",
    );
    expect(
      screen.getByRole("button", { name: "Lunes, 2 de marzo, con gastos" }),
    ).toBeInTheDocument();
  });

  it("selects a day on click", async () => {
    const { onSelect } = renderCalendar("2026-03");
    await userEvent.click(screen.getByRole("button", { name: "Viernes, 20 de marzo" }));
    expect(onSelect).toHaveBeenCalledWith("2026-03-20");
  });
});

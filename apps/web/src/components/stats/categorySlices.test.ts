import type { Category, CategoryTotal } from "@expense-manager/shared";
import { describe, expect, it } from "vitest";
import { CATEGORY_COLORS, OTHER_CATEGORIES_COLOR } from "../../lib/chartTheme";
import { buildSlices } from "./categorySlices";

// The user's categories in id order: the 5 defaults first, then the ones created later.
const names = [
  "Comida",
  "Transporte",
  "Servicios",
  "Entretenimiento",
  "Otros",
  "Supermercado",
  "Salud",
  "Hogar",
  "Mascotas",
  "Regalos",
];
const categories: Category[] = names.map((name, i) => ({
  id: `00000000-0000-7000-8000-${String(i).padStart(12, "0")}`,
  name,
  color: null,
  isFallback: name === "Otros",
}));
const idOf = (name: string) => categories.find((c) => c.name === name)!.id;
const colorOf = (name: string) => CATEGORY_COLORS[names.indexOf(name)];

// A breakdown as the API sends it: sorted by total, largest first.
function breakdown(...rows: [name: string, total: number][]): CategoryTotal[] {
  const sum = rows.reduce((acc, [, total]) => acc + total, 0);
  return rows.map(([name, total]) => ({
    categoryId: idOf(name),
    name,
    total: total.toFixed(2),
    expenseCount: 1,
    percentage: String((total / sum) * 100),
  }));
}

describe("buildSlices", () => {
  it("gives the 5 largest categories their own slice, even ones the user created", () => {
    const slices = buildSlices(
      breakdown(
        ["Supermercado", 256600],
        ["Servicios", 114700],
        ["Comida", 105800],
        ["Entretenimiento", 102700],
        ["Salud", 100800],
        ["Transporte", 70600],
        ["Otros", 50000],
        ["Hogar", 32400],
      ),
      categories,
    );

    expect(slices.map((s) => s.name)).toEqual([
      "Supermercado",
      "Servicios",
      "Comida",
      "Entretenimiento",
      "Salud",
      "Otras",
    ]);
    expect(slices[5]!.grouped.map((c) => c.name)).toEqual(["Transporte", "Otros", "Hogar"]);
    expect(slices[5]!.total).toBe("153000.00");
    expect(slices[5]!.color).toBe(OTHER_CATEGORIES_COLOR);
  });

  it("keeps each of the first 8 categories in its own color, whatever its rank", () => {
    const slices = buildSlices(
      breakdown(["Hogar", 300], ["Supermercado", 200], ["Comida", 100]),
      categories,
    );

    expect(slices.map((s) => s.color)).toEqual([
      colorOf("Hogar"),
      colorOf("Supermercado"),
      colorOf("Comida"),
    ]);
  });

  it("gives a category beyond the 8th a color no visible slice is using", () => {
    const slices = buildSlices(
      breakdown(["Mascotas", 400], ["Regalos", 300], ["Comida", 200], ["Transporte", 100]),
      categories,
    );
    const colors = slices.map((s) => s.color);

    expect(new Set(colors).size).toBe(colors.length);
    expect(colors[2]).toBe(colorOf("Comida"));
    expect(colors[3]).toBe(colorOf("Transporte"));
    expect(colors).not.toContain(OTHER_CATEGORIES_COLOR);
  });

  it("shows a lone sixth category instead of an 'Otras' that holds only it", () => {
    const slices = buildSlices(
      breakdown(
        ["Supermercado", 600],
        ["Comida", 500],
        ["Servicios", 400],
        ["Salud", 300],
        ["Hogar", 200],
        ["Transporte", 100],
      ),
      categories,
    );

    expect(slices.map((s) => s.name)).toEqual([
      "Supermercado",
      "Comida",
      "Servicios",
      "Salud",
      "Hogar",
      "Transporte",
    ]);
    expect(slices.every((s) => s.grouped.length === 0)).toBe(true);
  });

  it("never repeats a color, even with six slices of categories beyond the 8th", () => {
    const many: Category[] = Array.from({ length: 14 }, (_, i) => ({
      id: `00000000-0000-7000-8000-${String(i).padStart(12, "0")}`,
      name: `Categoría ${i}`,
      color: null,
      isFallback: i === 0,
    }));
    const rows: CategoryTotal[] = many.slice(8).map((c, i) => ({
      categoryId: c.id,
      name: c.name,
      total: `${600 - i * 100}.00`,
      expenseCount: 1,
      percentage: String(100 / 6),
    }));

    const colors = buildSlices(rows, many).map((s) => s.color);

    expect(colors).toHaveLength(6);
    expect(new Set(colors).size).toBe(6);
  });

  it("returns no 'Otras' when there are 5 categories or fewer", () => {
    const slices = buildSlices(breakdown(["Comida", 200], ["Transporte", 100]), categories);

    expect(slices.map((s) => s.name)).toEqual(["Comida", "Transporte"]);
  });
});

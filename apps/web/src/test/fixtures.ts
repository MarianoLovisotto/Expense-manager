import type { Category } from "@expense-manager/shared";

export const comida: Category = {
  id: "01a2682f-1841-7d6d-a1c6-cee7586f6df1",
  name: "Comida",
  color: null,
  isFallback: false,
};
export const transporte: Category = {
  id: "01a2682f-184d-743b-b039-dd2e4421b602",
  name: "Transporte",
  color: null,
  isFallback: false,
};
export const otros: Category = {
  id: "01a2682f-184d-757b-810a-061e3cf8a5e2",
  name: "Otros",
  color: null,
  isFallback: true,
};
export const categories = [comida, transporte, otros];

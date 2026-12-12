import { categorySchema, type CategoryInput } from "@expense-manager/shared";
import { z } from "zod";
import { apiFetch } from "../lib/apiClient";

export function fetchCategories() {
  return apiFetch("/categories", { schema: z.array(categorySchema) });
}

export function createCategory(input: CategoryInput) {
  return apiFetch("/categories", { method: "POST", body: input, schema: categorySchema });
}

export function renameCategory(id: string, input: CategoryInput) {
  return apiFetch(`/categories/${id}`, { method: "PATCH", body: input, schema: categorySchema });
}

export function deleteCategory(id: string, moveTo?: string) {
  const query = moveTo ? `?${new URLSearchParams({ moveTo }).toString()}` : "";
  return apiFetch(`/categories/${id}${query}`, { method: "DELETE" });
}

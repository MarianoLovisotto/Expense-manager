import {
  categoryRuleSchema,
  expenseSchema,
  type ExpenseCreateInput,
  type ExpenseUpdateInput,
  type YearMonth,
} from "@expense-manager/shared";
import { z } from "zod";
import { apiFetch } from "../lib/apiClient";

export function fetchMonthExpenses(month: YearMonth) {
  const query = new URLSearchParams({ month }).toString();
  return apiFetch(`/expenses?${query}`, { schema: z.array(expenseSchema) });
}

export function createExpense(input: ExpenseCreateInput) {
  return apiFetch("/expenses", { method: "POST", body: input, schema: expenseSchema });
}

export function updateExpense(id: string, patch: ExpenseUpdateInput) {
  return apiFetch(`/expenses/${id}`, { method: "PATCH", body: patch, schema: expenseSchema });
}

export function deleteExpense(id: string) {
  return apiFetch(`/expenses/${id}`, { method: "DELETE" });
}

export function fetchCategoryRules() {
  return apiFetch("/category-rules", { schema: z.array(categoryRuleSchema) });
}

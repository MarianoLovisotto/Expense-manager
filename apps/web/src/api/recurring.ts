import {
  expenseSchema,
  recurringPendingSchema,
  recurringRuleSchema,
  type IsoDate,
  type RecurringConfirmInput,
  type RecurringDismissInput,
  type RecurringRuleCreateInput,
  type RecurringRuleUpdateInput,
} from "@expense-manager/shared";
import { z } from "zod";
import { apiFetch } from "../lib/apiClient";

export function fetchRecurringRules() {
  return apiFetch("/recurring-rules", { schema: z.array(recurringRuleSchema) });
}

export function createRecurringRule(input: RecurringRuleCreateInput) {
  return apiFetch("/recurring-rules", { method: "POST", body: input, schema: recurringRuleSchema });
}

// After a schedule change on a rule with history, the response is a new rule (another id).
export function updateRecurringRule(id: string, patch: RecurringRuleUpdateInput) {
  return apiFetch(`/recurring-rules/${id}`, {
    method: "PATCH",
    body: patch,
    schema: recurringRuleSchema,
  });
}

export function deleteRecurringRule(id: string) {
  return apiFetch(`/recurring-rules/${id}`, { method: "DELETE" });
}

export function fetchRecurringPending(today: IsoDate) {
  const query = new URLSearchParams({ today }).toString();
  return apiFetch(`/recurring-rules/pending?${query}`, {
    schema: z.array(recurringPendingSchema),
  });
}

export function confirmRecurringPending(ruleId: string, input: RecurringConfirmInput) {
  return apiFetch(`/recurring-rules/${ruleId}/confirm`, {
    method: "POST",
    body: input,
    schema: expenseSchema,
  });
}

export function dismissRecurringPending(ruleId: string, input: RecurringDismissInput) {
  return apiFetch(`/recurring-rules/${ruleId}/dismiss`, { method: "POST", body: input });
}

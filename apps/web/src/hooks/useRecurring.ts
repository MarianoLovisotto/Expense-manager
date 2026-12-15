import type {
  IsoDate,
  RecurringConfirmInput,
  RecurringDismissInput,
  RecurringRuleCreateInput,
  RecurringRuleUpdateInput,
} from "@expense-manager/shared";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  confirmRecurringPending,
  createRecurringRule,
  deleteRecurringRule,
  dismissRecurringPending,
  fetchRecurringPending,
  fetchRecurringRules,
  updateRecurringRule,
} from "../api/recurring";
import { invalidateExpenseData } from "./useExpenses";

// Rules and pending items hang from ["recurring"]: any change to a rule can change its pending
// items (amount, description, schedule), so both are invalidated together.
export const recurringKeys = {
  all: ["recurring"] as const,
  rules: ["recurring", "rules"] as const,
  pending: (today: IsoDate) => ["recurring", "pending", today] as const,
};

export const invalidateRecurringData = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: recurringKeys.all });

export function useRecurringRules() {
  return useQuery({ queryKey: recurringKeys.rules, queryFn: fetchRecurringRules });
}

// "Today" is part of the key: after midnight, the new day's items show up on the next fetch.
export function useRecurringPending(today: IsoDate) {
  return useQuery({
    queryKey: recurringKeys.pending(today),
    queryFn: () => fetchRecurringPending(today),
  });
}

export function useCreateRecurringRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RecurringRuleCreateInput) => createRecurringRule(input),
    onSuccess: () => invalidateRecurringData(queryClient),
  });
}

export function useUpdateRecurringRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: RecurringRuleUpdateInput }) =>
      updateRecurringRule(id, patch),
    onSuccess: () => invalidateRecurringData(queryClient),
  });
}

export function useDeleteRecurringRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteRecurringRule(id),
    onSuccess: () => invalidateRecurringData(queryClient),
  });
}

// Confirming creates an expense: the calendar, the day's list and the stats change too.
export function useConfirmRecurringPending() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ruleId, input }: { ruleId: string; input: RecurringConfirmInput }) =>
      confirmRecurringPending(ruleId, input),
    onSuccess: () =>
      Promise.all([invalidateRecurringData(queryClient), invalidateExpenseData(queryClient)]),
  });
}

export function useDismissRecurringPending() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ruleId, input }: { ruleId: string; input: RecurringDismissInput }) =>
      dismissRecurringPending(ruleId, input),
    onSuccess: () => invalidateRecurringData(queryClient),
  });
}

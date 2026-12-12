import type { ExpenseCreateInput, ExpenseUpdateInput, YearMonth } from "@expense-manager/shared";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  createExpense,
  deleteExpense,
  fetchCategoryRules,
  fetchMonthExpenses,
  updateExpense,
} from "../api/expenses";
import { statsKeys } from "./useStats";

// Hierarchical keys: invalidating ["expenses"] covers every month at once.
export const expenseKeys = {
  all: ["expenses"] as const,
  month: (month: YearMonth) => ["expenses", "month", month] as const,
};
export const categoryRuleKeys = { all: ["category-rules"] as const };

/**
 * One query per month: the calendar needs to know which days have expenses, and the selected
 * day's list is filtered from the same data, so clicking another day doesn't make a request.
 */
export function useMonthExpenses(month: YearMonth) {
  return useQuery({
    queryKey: expenseKeys.month(month),
    queryFn: () => fetchMonthExpenses(month),
    // While a new month loads, keep showing the previous one instead of a loading state that
    // would unmount the form and lose what the user was typing.
    placeholderData: keepPreviousData,
  });
}

// Few rules per user: loaded once and looked up in the browser while the user types.
export function useCategoryRules() {
  return useQuery({ queryKey: categoryRuleKeys.all, queryFn: fetchCategoryRules });
}

/**
 * After any change to expenses, every month is invalidated (editing the date can move an expense
 * to another month), and so are the rules (choosing a category updates them) and the stats. Only the queries on
 * screen are refetched right away; the rest are refetched when they're used again.
 */
export function invalidateExpenseData(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: expenseKeys.all }),
    queryClient.invalidateQueries({ queryKey: categoryRuleKeys.all }),
    queryClient.invalidateQueries({ queryKey: statsKeys.all }),
  ]);
}

export function useCreateExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ExpenseCreateInput) => createExpense(input),
    onSuccess: () => invalidateExpenseData(queryClient),
  });
}

export function useUpdateExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ExpenseUpdateInput }) =>
      updateExpense(id, patch),
    onSuccess: () => invalidateExpenseData(queryClient),
  });
}

export function useDeleteExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteExpense(id),
    onSuccess: () => invalidateExpenseData(queryClient),
  });
}

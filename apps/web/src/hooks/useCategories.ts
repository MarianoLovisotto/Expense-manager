import type { CategoryInput } from "@expense-manager/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createCategory, deleteCategory, fetchCategories, renameCategory } from "../api/categories";
import { invalidateExpenseData } from "./useExpenses";
import { invalidateRecurringData } from "./useRecurring";
import { statsKeys } from "./useStats";

// Single source for the query key, so reads and invalidations can't get out of sync.
export const categoryKeys = { all: ["categories"] as const };

export function useCategories() {
  return useQuery({ queryKey: categoryKeys.all, queryFn: fetchCategories });
}

// Every mutation invalidates the list instead of editing the cache by hand: the server stays
// the source of truth (ordering, trimmed names) at the cost of one extra GET.
export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CategoryInput) => createCategory(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryKeys.all }),
  });
}

export function useRenameCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CategoryInput }) => renameCategory(id, input),
    // The stats show category names.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: categoryKeys.all }),
        queryClient.invalidateQueries({ queryKey: statsKeys.all }),
      ]),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, moveTo }: { id: string; moveTo?: string | undefined }) =>
      deleteCategory(id, moveTo),
    // With moveTo, the expenses, category rules and recurring rules of the deleted category now
    // point to another one.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: categoryKeys.all }),
        invalidateExpenseData(queryClient),
        invalidateRecurringData(queryClient),
      ]),
  });
}

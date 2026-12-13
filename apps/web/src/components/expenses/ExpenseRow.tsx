import type { Category, CategoryRule, Expense } from "@expense-manager/shared";
import { useState } from "react";
import { useDeleteExpense, useUpdateExpense } from "../../hooks/useExpenses";
import { apiErrorMessage } from "../../lib/apiErrors";
import { formatAmount } from "../../lib/money";
import { Button } from "../Button";
import { FormError } from "../FormError";
import { ExpenseForm, type ExpenseFormValues } from "./ExpenseForm";

type ExpenseRowProps = {
  expense: Expense;
  categories: Category[];
  rules: CategoryRule[];
};

type Mode = "view" | "edit" | "confirmDelete";

export function ExpenseRow({ expense, categories, rules }: ExpenseRowProps) {
  const [mode, setMode] = useState<Mode>("view");
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();
  const categoryName = categories.find((c) => c.id === expense.categoryId)?.name ?? "—";

  async function handleUpdate(values: ExpenseFormValues) {
    // Only the fields that changed. Above all, categoryId goes only if the user changed it:
    // sending it always would re-save this expense's category as the rule for its description
    // and undo a newer choice made on another expense.
    const patch = {
      ...(values.description !== expense.description && { description: values.description }),
      ...(values.amount !== expense.amount && { amount: values.amount }),
      ...(values.date !== expense.date && { date: values.date }),
      ...(values.categoryId !== expense.categoryId && { categoryId: values.categoryId }),
    };
    if (Object.keys(patch).length > 0) {
      await updateExpense.mutateAsync({ id: expense.id, patch });
    }
    setMode("view");
  }

  if (mode === "edit") {
    return (
      <li className="px-4 py-4">
        <ExpenseForm
          mode="edit"
          defaultValues={expense}
          categories={categories}
          rules={rules}
          onSubmit={handleUpdate}
          onCancel={() => setMode("view")}
        />
      </li>
    );
  }

  return (
    <li className="px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900">{expense.description}</p>
          <p className="text-sm text-slate-500">{categoryName}</p>
        </div>
        {/* On phones the amount sits above the buttons, so the description keeps room to show. */}
        <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatAmount(expense.amount)}
          </span>
          <div className="flex items-center gap-1 sm:gap-2">
            {mode === "view" ? (
              <>
                <Button variant="ghost" onClick={() => setMode("edit")}>
                  Editar
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setMode("confirmDelete")}
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  Eliminar
                </Button>
              </>
            ) : (
              <>
                <Button onClick={() => setMode("view")} disabled={deleteExpense.isPending}>
                  Cancelar
                </Button>
                <Button
                  variant="danger"
                  onClick={() => deleteExpense.mutate(expense.id)}
                  disabled={deleteExpense.isPending}
                >
                  {deleteExpense.isPending ? "Eliminando…" : "Confirmar"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
      {deleteExpense.isError && (
        <div className="mt-2">
          <FormError message={apiErrorMessage(deleteExpense.error)} />
        </div>
      )}
    </li>
  );
}

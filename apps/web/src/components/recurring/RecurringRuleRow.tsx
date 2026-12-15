import type { Category, IsoDate, RecurringRule } from "@expense-manager/shared";
import { useState } from "react";
import { useDeleteRecurringRule, useUpdateRecurringRule } from "../../hooks/useRecurring";
import { apiErrorMessage } from "../../lib/apiErrors";
import { formatAmount } from "../../lib/money";
import { amountToInput, buildRulePatch, describeSchedule } from "../../lib/recurring";
import { Button } from "../Button";
import { FormError } from "../FormError";
import { RecurringRuleForm, type RecurringRuleFormValues } from "./RecurringRuleForm";

type RecurringRuleRowProps = { rule: RecurringRule; categories: Category[]; today: IsoDate };

type Mode = "view" | "edit" | "confirmDelete";

export function RecurringRuleRow({ rule, categories, today }: RecurringRuleRowProps) {
  const [mode, setMode] = useState<Mode>("view");
  const updateRule = useUpdateRecurringRule();
  const deleteRule = useDeleteRecurringRule();
  const categoryName = categories.find((c) => c.id === rule.categoryId)?.name ?? "—";

  async function handleUpdate(values: RecurringRuleFormValues) {
    const patch = buildRulePatch(rule, values);
    // Nothing changed: no request.
    if (Object.keys(patch).length > 0) {
      await updateRule.mutateAsync({ id: rule.id, patch: { ...patch, today } });
    }
    setMode("view");
  }

  if (mode === "edit") {
    return (
      <li className="px-4 py-4">
        <RecurringRuleForm
          mode="edit"
          hasHistory={rule.hasHistory}
          defaultValues={{ ...rule, amount: amountToInput(rule.amount), day: String(rule.day) }}
          categories={categories}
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
          <p className="truncate font-medium text-slate-900">{rule.description}</p>
          <p className="text-sm text-slate-500">
            {describeSchedule(rule.frequency, rule.day)} · {categoryName}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatAmount(rule.amount)}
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
                <Button onClick={() => setMode("view")} disabled={deleteRule.isPending}>
                  Cancelar
                </Button>
                <Button
                  variant="danger"
                  onClick={() => deleteRule.mutate(rule.id)}
                  disabled={deleteRule.isPending}
                >
                  {deleteRule.isPending ? "Eliminando…" : "Confirmar"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
      {mode === "confirmDelete" && (
        <p className="mt-2 text-sm text-slate-600">
          Deja de generar gastos previstos. Los que ya confirmaste se mantienen.
        </p>
      )}
      {deleteRule.isError && (
        <div className="mt-2">
          <FormError message={apiErrorMessage(deleteRule.error)} />
        </div>
      )}
    </li>
  );
}

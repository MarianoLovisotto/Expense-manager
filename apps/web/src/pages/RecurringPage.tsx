import { todayLocal } from "@expense-manager/shared";
import { Button } from "../components/Button";
import { RecurringRuleForm } from "../components/recurring/RecurringRuleForm";
import { RecurringRuleRow } from "../components/recurring/RecurringRuleRow";
import { useCategories } from "../hooks/useCategories";
import { useCreateRecurringRule, useRecurringRules } from "../hooks/useRecurring";
import { apiErrorMessage } from "../lib/apiErrors";
import { dayFromDate } from "../lib/recurring";

export function RecurringPage() {
  const today = todayLocal();
  const rulesQuery = useRecurringRules();
  const categoriesQuery = useCategories();
  const createRule = useCreateRecurringRule();

  const categories = categoriesQuery.data;
  const rules = rulesQuery.data;
  const error = rulesQuery.error ?? categoriesQuery.error;
  const fallbackId = categories?.find((c) => c.isFallback)?.id ?? "";

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900">Recurrentes</h1>
      <p className="mt-2 text-slate-600">
        Los gastos que se repiten, como el alquiler o una clase semanal. Cuando llega la fecha,
        aparecen en <strong>Inicio</strong> para que los confirmes, con el monto real, o los
        descartes. Solo los confirmados cuentan como gastos.
      </p>

      {error ? (
        <div className="mt-8 flex items-center gap-3">
          <p role="alert" className="text-red-700">
            {apiErrorMessage(error)}
          </p>
          <Button
            onClick={() => {
              void rulesQuery.refetch();
              void categoriesQuery.refetch();
            }}
          >
            Reintentar
          </Button>
        </div>
      ) : !categories || !rules ? (
        <p className="mt-8 text-slate-600">Cargando recurrentes…</p>
      ) : (
        <section className="mt-8 flex flex-col gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-700">Nuevo recurrente</h2>
            <RecurringRuleForm
              mode="create"
              defaultValues={{
                description: "",
                amount: "",
                categoryId: fallbackId,
                frequency: "monthly",
                day: String(dayFromDate("monthly", today)),
                startDate: today,
              }}
              categories={categories}
              onSubmit={async (values) => {
                await createRule.mutateAsync(values);
              }}
            />
          </div>

          {rules.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
              Todavía no tenés gastos recurrentes.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              {rules.map((rule) => (
                <RecurringRuleRow key={rule.id} rule={rule} categories={categories} today={today} />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

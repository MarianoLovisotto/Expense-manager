import type { Category, CategoryRule, Expense, IsoDate } from "@expense-manager/shared";
import { useCreateExpense } from "../../hooks/useExpenses";
import { formatLongDate } from "../../lib/formatDates";
import { formatAmount, sumAmounts } from "../../lib/money";
import { ExpenseForm, type ExpenseFormValues } from "./ExpenseForm";
import { ExpenseRow } from "./ExpenseRow";

type DayExpensesProps = {
  date: IsoDate;
  expenses: Expense[];
  categories: Category[];
  rules: CategoryRule[];
};

export function DayExpenses({ date, expenses, categories, rules }: DayExpensesProps) {
  const createExpense = useCreateExpense();
  const fallbackId = categories.find((c) => c.isFallback)?.id ?? "";

  async function handleCreate(values: ExpenseFormValues) {
    // The category always goes in the request: it's what the user saw selected, so the API
    // saves it as the rule for this description (the last explicit choice wins).
    await createExpense.mutateAsync(values);
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold text-slate-900">{formatLongDate(date)}</h2>
        {expenses.length > 0 && (
          <p className="text-sm text-slate-600">
            Total:{" "}
            <span className="font-semibold text-slate-900 tabular-nums">
              {formatAmount(sumAmounts(expenses.map((e) => e.amount)))}
            </span>
          </p>
        )}
      </div>

      {expenses.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
          No hay gastos este día.
        </p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {expenses.map((expense) => (
            <ExpenseRow key={expense.id} expense={expense} categories={categories} rules={rules} />
          ))}
        </ul>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-sm font-semibold text-slate-700">Nuevo gasto</h3>
        <ExpenseForm
          mode="create"
          defaultValues={{ description: "", amount: "", date, categoryId: fallbackId }}
          categories={categories}
          rules={rules}
          onSubmit={handleCreate}
        />
      </div>
    </section>
  );
}

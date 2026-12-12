import type { Category, Expense, IsoDate } from "@expense-manager/shared";
import { formatLongDate } from "../../lib/formatDates";
import { formatAmount, sumAmounts } from "../../lib/money";
import { Button } from "../Button";

type DayDetailProps = {
  date: IsoDate;
  expenses: Expense[];
  categories: Category[];
  onClose: () => void;
};

// How a day's total splits into its expenses, highest first.
export function DayDetail({ date, expenses, categories, onClose }: DayDetailProps) {
  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? "—";
  const sorted = [...expenses].sort((a, b) => Number(b.amount) - Number(a.amount));

  return (
    <section
      aria-label={`Detalle del ${formatLongDate(date)}`}
      className="mt-4 rounded-xl bg-slate-50 p-4"
    >
      <div className="mb-2 flex items-center justify-between gap-4">
        <h3 className="font-semibold text-slate-900">
          {formatLongDate(date)}
          {expenses.length > 0 && (
            <span className="ml-2 font-normal text-slate-600 tabular-nums">
              {formatAmount(sumAmounts(expenses.map((e) => e.amount)))}
            </span>
          )}
        </h3>
        <Button variant="ghost" onClick={onClose}>
          Cerrar
        </Button>
      </div>
      {sorted.length === 0 ? (
        <p className="text-sm text-slate-500">No hay gastos este día.</p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {sorted.map((expense) => (
            <li key={expense.id} className="flex items-center justify-between gap-4 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900">{expense.description}</p>
                <p className="text-slate-500">{categoryName(expense.categoryId)}</p>
              </div>
              <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                {formatAmount(expense.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

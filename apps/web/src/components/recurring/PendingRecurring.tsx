import {
  amountSchema,
  type Category,
  type IsoDate,
  type RecurringPending,
} from "@expense-manager/shared";
import { useState } from "react";
import {
  useConfirmRecurringPending,
  useDismissRecurringPending,
  useRecurringPending,
} from "../../hooks/useRecurring";
import { apiErrorMessage } from "../../lib/apiErrors";
import { formatLongDate } from "../../lib/formatDates";
import { formatAmount, normalizeAmountInput } from "../../lib/money";
import { amountToInput } from "../../lib/recurring";
import { Button } from "../Button";
import { FormError } from "../FormError";
import { FormField } from "../FormField";

// More than this and the list collapses: after weeks without opening the app, a weekly rule
// alone can pile up many items, and the calendar shouldn't end up below the fold.
const VISIBLE_ITEMS = 5;

type PendingRecurringProps = { today: IsoDate; categories: Category[] };

/**
 * Recurring expenses whose date has arrived and that the user hasn't resolved yet. Hidden when
 * there are none: it's a to-do list, not a permanent part of the page.
 */
export function PendingRecurring({ today, categories }: PendingRecurringProps) {
  const { data: items, error } = useRecurringPending(today);
  const [expanded, setExpanded] = useState(false);

  if (error) {
    return (
      <p role="alert" className="text-sm text-red-700">
        No se pudieron cargar los gastos recurrentes pendientes.
      </p>
    );
  }
  if (!items || items.length === 0) return null;

  const visible = expanded ? items : items.slice(0, VISIBLE_ITEMS);
  const hidden = items.length - visible.length;

  return (
    <section
      aria-labelledby="pending-recurring-title"
      className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4"
    >
      <h2 id="pending-recurring-title" className="font-semibold text-slate-900">
        Pendientes de confirmar <span className="text-slate-500">({items.length})</span>
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Gastos recurrentes que ya llegaron. Confirmalos para que cuenten, o descartalos si no los
        tuviste.
      </p>
      <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {visible.map((item) => (
          <PendingItem
            key={`${item.ruleId}-${item.date}`}
            item={item}
            today={today}
            categoryName={categories.find((c) => c.id === item.categoryId)?.name ?? "—"}
          />
        ))}
      </ul>
      {hidden > 0 && (
        <Button variant="ghost" onClick={() => setExpanded(true)} className="mt-2">
          Ver los {items.length} pendientes
        </Button>
      )}
    </section>
  );
}

type PendingItemProps = { item: RecurringPending; today: IsoDate; categoryName: string };

function PendingItem({ item, today, categoryName }: PendingItemProps) {
  const confirm = useConfirmRecurringPending();
  const dismiss = useDismissRecurringPending();
  const [editingAmount, setEditingAmount] = useState(false);
  const [amount, setAmount] = useState(() => amountToInput(item.amount));
  const [amountError, setAmountError] = useState<string>();

  const isPending = confirm.isPending || dismiss.isPending;
  const error = confirm.error ?? dismiss.error;
  // An item from another year says so: "Viernes, 26 de diciembre de 2025".
  const date =
    item.date.slice(0, 4) === today.slice(0, 4)
      ? formatLongDate(item.date)
      : `${formatLongDate(item.date)} de ${item.date.slice(0, 4)}`;

  const confirmWith = (corrected?: string) =>
    confirm.mutate({
      ruleId: item.ruleId,
      input: { date: item.date, today, ...(corrected !== undefined && { amount: corrected }) },
    });

  function handleConfirmAmount(event: React.FormEvent) {
    event.preventDefault();
    const parsed = amountSchema.safeParse(normalizeAmountInput(amount));
    if (!parsed.success) {
      setAmountError(parsed.error.issues[0]?.message);
      return;
    }
    confirmWith(parsed.data);
  }

  return (
    <li className="px-4 py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900">{item.description}</p>
          <p className="text-sm text-slate-500">
            {date} · {categoryName}
          </p>
        </div>
        {editingAmount ? (
          <form onSubmit={handleConfirmAmount} noValidate className="flex items-start gap-2">
            <div className="w-36">
              <FormField
                label={`Monto real de ${item.description}`}
                hideLabel
                autoFocus
                inputMode="decimal"
                autoComplete="off"
                value={amount}
                error={amountError}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setAmountError(undefined);
                }}
              />
            </div>
            <Button type="submit" variant="primary" disabled={isPending} className="py-2">
              {confirm.isPending ? "Confirmando…" : "Confirmar"}
            </Button>
            <Button onClick={() => setEditingAmount(false)} disabled={isPending} className="py-2">
              Cancelar
            </Button>
          </form>
        ) : (
          <div className="flex shrink-0 flex-wrap items-center gap-1 sm:gap-2">
            <span className="mr-1 font-semibold text-slate-900 tabular-nums">
              {formatAmount(item.amount)}
            </span>
            <Button variant="primary" onClick={() => confirmWith()} disabled={isPending}>
              {confirm.isPending ? "Confirmando…" : "Confirmar"}
            </Button>
            <Button variant="ghost" onClick={() => setEditingAmount(true)} disabled={isPending}>
              Otro monto
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                dismiss.mutate({ ruleId: item.ruleId, input: { date: item.date, today } })
              }
              disabled={isPending}
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              {dismiss.isPending ? "Descartando…" : "Descartar"}
            </Button>
          </div>
        )}
      </div>
      {error && (
        <div className="mt-2">
          <FormError message={apiErrorMessage(error)} />
        </div>
      )}
    </li>
  );
}

import {
  categoryHasExpensesDetailsSchema,
  categoryNameSchema,
  type Category,
} from "@expense-manager/shared";
import { useEffect, useId, useRef, useState } from "react";
import { useCreateCategory, useDeleteCategory } from "../../hooks/useCategories";
import { apiErrorMessage, isApiError } from "../../lib/apiErrors";
import { Button } from "../Button";
import { FormError } from "../FormError";
import { FormField } from "../FormField";

const NEW_CATEGORY = "__new__";

type DeleteCategoryDialogProps = {
  category: Category;
  categories: Category[];
  onClose: () => void;
};

type Step =
  { kind: "confirm" } | { kind: "move"; expenseCount: number; recurringRuleCount: number };

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * Two-step deletion. First it tries a plain DELETE; the front end doesn't know whether the
 * category has expenses, and asking first would leave a gap where a new expense could slip in.
 * If the API answers 409 CATEGORY_HAS_EXPENSES, the dialog asks where to move them (an existing
 * category or a new one) and deletes again with `moveTo`.
 *
 * Uses the native <dialog> element: showModal() gives focus trapping, Escape to close and
 * an inert background without extra libraries.
 */
export function DeleteCategoryDialog({ category, categories, onClose }: DeleteCategoryDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const deleteCategory = useDeleteCategory();
  const createCategory = useCreateCategory();

  const [step, setStep] = useState<Step>({ kind: "confirm" });
  const [error, setError] = useState<string>();

  const targets = categories.filter((c) => c.id !== category.id);
  // The fallback is the natural default destination: it's where uncategorized expenses go.
  const [target, setTarget] = useState(
    () => targets.find((c) => c.isFallback)?.id ?? targets[0]?.id ?? NEW_CATEGORY,
  );
  const [newName, setNewName] = useState("");
  const [newNameError, setNewNameError] = useState<string>();

  const isPending = deleteCategory.isPending || createCategory.isPending;

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  async function handleConfirm() {
    setError(undefined);
    try {
      await deleteCategory.mutateAsync({ id: category.id });
      onClose();
    } catch (err) {
      if (isApiError(err, "CATEGORY_HAS_EXPENSES")) {
        const details = categoryHasExpensesDetailsSchema.safeParse(err.details);
        setStep({
          kind: "move",
          expenseCount: details.success ? details.data.expenseCount : 0,
          recurringRuleCount: details.success ? details.data.recurringRuleCount : 0,
        });
        return;
      }
      setError(apiErrorMessage(err));
    }
  }

  async function handleMove(event: React.FormEvent) {
    event.preventDefault();
    setError(undefined);
    setNewNameError(undefined);

    let moveTo = target;
    if (target === NEW_CATEGORY) {
      const parsed = categoryNameSchema.safeParse(newName);
      if (!parsed.success) {
        setNewNameError(parsed.error.issues[0]?.message);
        return;
      }
      try {
        const created = await createCategory.mutateAsync({ name: parsed.data });
        moveTo = created.id;
        // If the delete below fails, a retry reuses this category instead of creating it again.
        setTarget(created.id);
      } catch (err) {
        if (isApiError(err, "CATEGORY_NAME_TAKEN")) setNewNameError(apiErrorMessage(err));
        else setError(apiErrorMessage(err));
        return;
      }
    }

    try {
      await deleteCategory.mutateAsync({ id: category.id, moveTo });
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      // Escape fires "cancel": ignore it while a request is in flight.
      onCancel={(event) => {
        if (isPending) event.preventDefault();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-lg backdrop:bg-slate-900/40 sm:p-6"
    >
      <h2 id={titleId} className="text-lg font-semibold text-slate-900">
        Eliminar «{category.name}»
      </h2>

      {step.kind === "confirm" ? (
        <div className="mt-4 flex flex-col gap-4">
          <p className="text-sm text-slate-600">¿Seguro que querés eliminar esta categoría?</p>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button onClick={onClose} disabled={isPending}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={handleConfirm} disabled={isPending}>
              {isPending ? "Eliminando…" : "Eliminar"}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleMove} noValidate className="mt-4 flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            Esta categoría tiene <MoveSummary step={step} />. Elegí a qué categoría moverlos antes
            de eliminarla.
          </p>
          <FormError message={error} />
          <TargetSelect value={target} onChange={setTarget} targets={targets} />
          {target === NEW_CATEGORY && (
            <FormField
              label="Nombre de la nueva categoría"
              autoFocus
              autoComplete="off"
              value={newName}
              onChange={(event) => {
                setNewName(event.target.value);
                setNewNameError(undefined);
              }}
              error={newNameError}
            />
          )}
          <div className="flex justify-end gap-2">
            <Button onClick={onClose} disabled={isPending}>
              Cancelar
            </Button>
            <Button type="submit" variant="danger" disabled={isPending}>
              {isPending ? "Moviendo…" : "Mover y eliminar"}
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}

type TargetSelectProps = {
  value: string;
  onChange: (value: string) => void;
  targets: Category[];
};

function TargetSelect({ value, onChange, targets }: TargetSelectProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        Mover a
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
      >
        {targets.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
        <option value={NEW_CATEGORY}>+ Crear categoría nueva</option>
      </select>
    </div>
  );
}

/** "3 gastos", "1 gasto recurrente" or "3 gastos y 1 gasto recurrente". */
function MoveSummary({ step }: { step: Extract<Step, { kind: "move" }> }) {
  const parts = [
    step.expenseCount > 0 && plural(step.expenseCount, "gasto", "gastos"),
    step.recurringRuleCount > 0 &&
      plural(step.recurringRuleCount, "gasto recurrente", "gastos recurrentes"),
  ].filter((part) => part !== false);
  // Neither (e.g. a rule was deleted meanwhile): still ask where to move whatever is left.
  if (parts.length === 0) return <strong>gastos</strong>;
  return (
    <>
      {parts.map((part, i) => (
        <span key={part}>
          {i > 0 && " y "}
          <strong>{part}</strong>
        </span>
      ))}
    </>
  );
}

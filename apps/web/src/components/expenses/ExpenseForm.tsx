import { zodResolver } from "@hookform/resolvers/zod";
import {
  amountSchema,
  expenseDescriptionSchema,
  isoDateSchema,
  normalizeDescription,
  type Category,
  type CategoryRule,
} from "@expense-manager/shared";
import { useEffect, useId, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { apiErrorMessage, isApiError } from "../../lib/apiErrors";
import { normalizeAmountInput } from "../../lib/money";
import { Button } from "../Button";
import { FormError } from "../FormError";
import { FormField } from "../FormField";

// The form's schema reuses the shared field schemas. The only difference from the API's: the
// amount is typed Argentine-style ("1.500,50") and normalized before validating.
const expenseFormSchema = z.object({
  description: expenseDescriptionSchema,
  amount: z.string().transform(normalizeAmountInput).pipe(amountSchema),
  date: isoDateSchema,
  categoryId: z.uuid("Elegí una categoría"),
});

export type ExpenseFormInput = z.input<typeof expenseFormSchema>;
export type ExpenseFormValues = z.output<typeof expenseFormSchema>;

type ExpenseFormProps = {
  defaultValues: ExpenseFormInput;
  categories: Category[];
  rules: CategoryRule[];
  // Create mode: the date follows the day selected in the calendar, and the category is
  // preselected from the rules while the user types. Edit mode: date field, category as saved.
  mode: "create" | "edit";
  onSubmit: (values: ExpenseFormValues) => Promise<void>;
  onCancel?: () => void;
};

export function ExpenseForm({
  defaultValues,
  categories,
  rules,
  mode,
  onSubmit,
  onCancel,
}: ExpenseFormProps) {
  const categorySelectId = useId();
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    reset,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormInput, unknown, ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    reValidateMode: "onSubmit",
    defaultValues,
  });

  const fallbackId = categories.find((c) => c.isFallback)?.id ?? "";
  const ruleMap = useMemo(
    () => new Map(rules.map((rule) => [rule.normalizedName, rule.categoryId])),
    [rules],
  );
  // Once the user picks a category by hand, typing no longer overrides it.
  const [categoryChosenByHand, setCategoryChosenByHand] = useState(false);

  function suggestCategory(description: string) {
    const ruleCategory = ruleMap.get(normalizeDescription(description));
    // A rule may point to a category that's no longer in the cached list: use the fallback.
    return ruleCategory && categories.some((c) => c.id === ruleCategory)
      ? ruleCategory
      : fallbackId;
  }

  // In create mode the date isn't a field: it's the day selected in the calendar.
  useEffect(() => {
    if (mode === "create") setValue("date", defaultValues.date);
  }, [mode, defaultValues.date, setValue]);

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
      if (mode === "create") {
        setCategoryChosenByHand(false);
        reset({ description: "", amount: "", date: values.date, categoryId: fallbackId });
        setFocus("description");
      }
    } catch (error) {
      setError(isApiError(error, "INVALID_CATEGORY") ? "categoryId" : "root", {
        message: apiErrorMessage(error),
      });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <FormError message={errors.root?.message} />
      <FormField
        label="Descripción"
        autoComplete="off"
        placeholder="Ej.: Supermercado"
        error={errors.description?.message}
        {...register("description", {
          onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
            clearErrors("description");
            if (mode === "create" && !categoryChosenByHand) {
              setValue("categoryId", suggestCategory(event.target.value));
            }
          },
        })}
      />
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="Monto"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          error={errors.amount?.message}
          {...register("amount", { onChange: () => clearErrors("amount") })}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor={categorySelectId} className="text-sm font-medium text-slate-700">
            Categoría
          </label>
          <select
            id={categorySelectId}
            aria-invalid={errors.categoryId ? true : undefined}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 aria-invalid:border-red-500"
            {...register("categoryId", {
              onChange: () => {
                setCategoryChosenByHand(true);
                clearErrors("categoryId");
              },
            })}
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          {errors.categoryId && <p className="text-sm text-red-600">{errors.categoryId.message}</p>}
        </div>
      </div>
      {mode === "edit" && (
        <FormField
          label="Fecha"
          type="date"
          error={errors.date?.message}
          {...register("date", { onChange: () => clearErrors("date") })}
        />
      )}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button onClick={onCancel} disabled={isSubmitting}>
            Cancelar
          </Button>
        )}
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {mode === "create"
            ? isSubmitting
              ? "Agregando…"
              : "Agregar gasto"
            : isSubmitting
              ? "Guardando…"
              : "Guardar"}
        </Button>
      </div>
    </form>
  );
}

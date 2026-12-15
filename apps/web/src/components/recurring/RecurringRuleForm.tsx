import { zodResolver } from "@hookform/resolvers/zod";
import {
  amountSchema,
  expenseDescriptionSchema,
  isoDateSchema,
  isValidIsoDate,
  isValidRecurringDay,
  recurringFrequencySchema,
  type Category,
  type RecurringFrequency,
} from "@expense-manager/shared";
import { useId } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { apiErrorMessage, isApiError } from "../../lib/apiErrors";
import { normalizeAmountInput } from "../../lib/money";
import { dayFromDate, FREQUENCY_LABELS, WEEKDAY_NAMES } from "../../lib/recurring";
import { Button } from "../Button";
import { FormError } from "../FormError";
import { FormField } from "../FormField";

// Same field schemas as the API. The amount is typed Argentine-style and normalized first, and
// the day comes from a <select> as text.
const ruleFormSchema = z
  .object({
    description: expenseDescriptionSchema,
    amount: z.string().transform(normalizeAmountInput).pipe(amountSchema),
    categoryId: z.uuid("Elegí una categoría"),
    frequency: recurringFrequencySchema,
    day: z.coerce.number<string>(),
    startDate: isoDateSchema,
  })
  .superRefine((values, ctx) => {
    if (!isValidRecurringDay(values.frequency, values.day)) {
      ctx.addIssue({ code: "custom", message: "Elegí un día válido", path: ["day"] });
    }
  });

export type RecurringRuleFormInput = z.input<typeof ruleFormSchema>;
export type RecurringRuleFormValues = z.output<typeof ruleFormSchema>;

const DAY_OPTIONS: Record<RecurringFrequency, { value: number; label: string }[]> = {
  weekly: WEEKDAY_NAMES.map((name, i) => ({ value: i + 1, label: name })),
  monthly: Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: String(i + 1) })),
};

const selectClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 aria-invalid:border-red-500 disabled:bg-slate-100 disabled:text-slate-500";

type RecurringRuleFormProps = {
  defaultValues: RecurringRuleFormInput;
  categories: Category[];
  // Edit mode of a rule with resolved dates: the start date is locked, and a change of frequency
  // or day applies from tomorrow (the API replaces the rule), which the form explains.
  hasHistory?: boolean;
  mode: "create" | "edit";
  onSubmit: (values: RecurringRuleFormValues) => Promise<void>;
  onCancel?: () => void;
};

export function RecurringRuleForm({
  defaultValues,
  categories,
  hasHistory = false,
  mode,
  onSubmit,
  onCancel,
}: RecurringRuleFormProps) {
  const categoryId = useId();
  const frequencyId = useId();
  const dayId = useId();
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    setError,
    clearErrors,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RecurringRuleFormInput, unknown, RecurringRuleFormValues>({
    resolver: zodResolver(ruleFormSchema),
    reValidateMode: "onSubmit",
    defaultValues,
  });

  const [frequency, day] = useWatch({ control, name: ["frequency", "day"] });
  const scheduleChanged =
    frequency !== defaultValues.frequency || String(day) !== String(defaultValues.day);

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
      if (mode === "create") reset(defaultValues);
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
        placeholder="Ej.: Alquiler"
        error={errors.description?.message}
        {...register("description", { onChange: () => clearErrors("description") })}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField
          label="Monto estimado"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          error={errors.amount?.message}
          {...register("amount", { onChange: () => clearErrors("amount") })}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor={categoryId} className="text-sm font-medium text-slate-700">
            Categoría
          </label>
          <select
            id={categoryId}
            aria-invalid={errors.categoryId ? true : undefined}
            className={selectClass}
            {...register("categoryId", { onChange: () => clearErrors("categoryId") })}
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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={frequencyId} className="text-sm font-medium text-slate-700">
            Frecuencia
          </label>
          <select
            id={frequencyId}
            className={selectClass}
            {...register("frequency", {
              // A day only means something for its frequency: switching picks the day that
              // matches the start date (its weekday, or its day of the month).
              onChange: (event: React.ChangeEvent<HTMLSelectElement>) => {
                const next = recurringFrequencySchema.parse(event.target.value);
                const start = getValues("startDate");
                const reference = isValidIsoDate(start) ? start : defaultValues.startDate;
                setValue("day", String(dayFromDate(next, reference)));
                clearErrors("day");
              },
            })}
          >
            {recurringFrequencySchema.options.map((option) => (
              <option key={option} value={option}>
                {FREQUENCY_LABELS[option]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={dayId} className="text-sm font-medium text-slate-700">
            {frequency === "weekly" ? "Día de la semana" : "Día del mes"}
          </label>
          <select
            id={dayId}
            aria-invalid={errors.day ? true : undefined}
            className={selectClass}
            {...register("day", { onChange: () => clearErrors("day") })}
          >
            {DAY_OPTIONS[frequency].map((option) => (
              <option key={option.value} value={String(option.value)}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.day && <p className="text-sm text-red-600">{errors.day.message}</p>}
        </div>
        <div className="col-span-2 sm:col-span-1">
          <FormField
            label="Desde"
            type="date"
            // readOnly, not disabled: react-hook-form drops the value of a disabled input.
            readOnly={hasHistory}
            error={errors.startDate?.message}
            {...register("startDate", { onChange: () => clearErrors("startDate") })}
          />
        </div>
      </div>
      {frequency === "monthly" && Number(day) > 28 && (
        <p className="text-sm text-slate-500">
          En los meses que no tienen ese día, el gasto aparece el último día del mes.
        </p>
      )}
      {mode === "create" && (
        <p className="text-sm text-slate-500">
          Si el inicio es anterior a hoy, vas a poder confirmar los gastos desde esa fecha.
        </p>
      )}
      {hasHistory && (
        <p className="text-sm text-slate-500">
          {scheduleChanged
            ? "El nuevo día rige desde mañana. Lo que ya pasó queda como estaba."
            : "Esta regla ya tiene gastos confirmados o descartados, así que su inicio no se puede cambiar."}
        </p>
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
              ? "Creando…"
              : "Crear recurrente"
            : isSubmitting
              ? "Guardando…"
              : "Guardar"}
        </Button>
      </div>
    </form>
  );
}

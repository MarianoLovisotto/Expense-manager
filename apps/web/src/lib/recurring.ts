import {
  isoWeekday,
  type IsoDate,
  type RecurringFrequency,
  type RecurringRule,
  type RecurringRuleCreateInput,
} from "@expense-manager/shared";

// UI text for recurring schedules. Weekdays use ISO numbering, like the API: 1 = Monday.

export const WEEKDAY_NAMES = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

// "Todos los lunes", "todos los sábados": only Saturday and Sunday take an -s.
const WEEKDAY_PLURALS = [
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábados",
  "domingos",
];

export const FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  weekly: "Semanal",
  monthly: "Mensual",
};

/** "Todos los viernes" / "El 10 de cada mes" / "El 31 de cada mes (o el último día)". */
export function describeSchedule(frequency: RecurringFrequency, day: number) {
  if (frequency === "weekly") return `Todos los ${WEEKDAY_PLURALS[day - 1] ?? "?"}`;
  // Days 29 to 31 don't exist in every month: those months use their last day.
  return day > 28 ? `El ${day} de cada mes (o el último día)` : `El ${day} de cada mes`;
}

/** "500000.00" → "500000,00": an API amount, ready to edit in an Argentine-style input. */
export function amountToInput(amount: string) {
  return amount.replace(".", ",");
}

/** The day that matches a date for each frequency: its weekday, or its day of the month. */
export function dayFromDate(frequency: RecurringFrequency, date: IsoDate) {
  return frequency === "weekly" ? isoWeekday(date) : Number(date.slice(8, 10));
}

/**
 * Builds the PATCH body of a rule with only what changed. Frequency and day always travel
 * together, and the start date isn't sent for a rule with history (the API would answer 409).
 */
export function buildRulePatch(rule: RecurringRule, values: RecurringRuleCreateInput) {
  const scheduleChanged = values.frequency !== rule.frequency || values.day !== rule.day;
  return {
    ...(values.description !== rule.description && { description: values.description }),
    ...(values.amount !== rule.amount && { amount: values.amount }),
    ...(values.categoryId !== rule.categoryId && { categoryId: values.categoryId }),
    ...(scheduleChanged && { frequency: values.frequency, day: values.day }),
    ...(!rule.hasHistory && values.startDate !== rule.startDate && { startDate: values.startDate }),
  };
}

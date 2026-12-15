import { z } from "zod";
import { isoDateSchema } from "./dates.js";
import { amountSchema, expenseDescriptionSchema } from "./expenses.js";

/**
 * Recurring expenses: a rule ("rent, on the 10th of every month") generates scheduled dates, and
 * each date that has arrived and isn't resolved yet is a pending item for the user to confirm or
 * dismiss. See docs/plan-v2.md, section 10 ("Gastos recurrentes").
 */

export const RECURRING_FREQUENCIES = ["weekly", "monthly"] as const;
export const recurringFrequencySchema = z.enum(RECURRING_FREQUENCIES);
export type RecurringFrequency = z.infer<typeof recurringFrequencySchema>;

/** Valid `day` per frequency: ISO weekday (1 = Monday ... 7 = Sunday) or day of the month. */
const MAX_DAY: Record<RecurringFrequency, number> = { weekly: 7, monthly: 31 };

export function isValidRecurringDay(frequency: RecurringFrequency, day: number) {
  return Number.isInteger(day) && day >= 1 && day <= MAX_DAY[frequency];
}

// Validation messages are UI text, so they stay in Spanish.
const DAY_MESSAGE = "Elegí un día válido";
const dayIssue = { code: "custom" as const, message: DAY_MESSAGE, path: ["day"] };

const ruleFields = {
  description: expenseDescriptionSchema,
  amount: amountSchema,
  categoryId: z.uuid(),
  frequency: recurringFrequencySchema,
  day: z.number().int(DAY_MESSAGE),
  startDate: isoDateSchema,
};

// POST /api/recurring-rules
export const recurringRuleCreateSchema = z.object(ruleFields).superRefine((rule, ctx) => {
  if (!isValidRecurringDay(rule.frequency, rule.day)) ctx.addIssue(dayIssue);
});

/**
 * PATCH /api/recurring-rules/:id: any subset of the fields, plus the client's `today`. A change
 * to the schedule applies from today on, never before, so the API needs to know today's date.
 * Frequency and day travel together: a day only means something for a given frequency.
 */
export const recurringRuleUpdateSchema = z
  .object({ ...ruleFields, today: isoDateSchema })
  .partial()
  .required({ today: true })
  .superRefine((patch, ctx) => {
    const { today: _today, ...fields } = patch;
    if (!Object.values(fields).some((value) => value !== undefined)) {
      ctx.addIssue({ code: "custom", message: "Nothing to update" });
    }
    if ((patch.frequency === undefined) !== (patch.day === undefined)) {
      ctx.addIssue({ code: "custom", message: "frequency and day go together", path: ["day"] });
    } else if (patch.frequency && patch.day !== undefined) {
      if (!isValidRecurringDay(patch.frequency, patch.day)) ctx.addIssue(dayIssue);
    }
  });

export const recurringRuleSchema = z.object({
  id: z.uuid(),
  description: z.string(),
  amount: z.string(),
  categoryId: z.uuid(),
  frequency: recurringFrequencySchema,
  day: z.number().int(),
  startDate: z.string(),
  // Has resolved dates (confirmed or dismissed): its start date can no longer change, and a
  // schedule change replaces it with a new rule from tomorrow on.
  hasHistory: z.boolean(),
});

// GET /api/recurring-rules/pending?today=YYYY-MM-DD
export const recurringPendingQuerySchema = z.object({ today: isoDateSchema });

export const recurringPendingSchema = z.object({
  ruleId: z.uuid(),
  date: z.string(),
  description: z.string(),
  amount: z.string(),
  categoryId: z.uuid(),
});

// POST /api/recurring-rules/:id/confirm: `amount` corrects the estimate for this date only.
export const recurringConfirmSchema = z.object({
  date: isoDateSchema,
  today: isoDateSchema,
  amount: amountSchema.optional(),
});

// POST /api/recurring-rules/:id/dismiss
export const recurringDismissSchema = z.object({ date: isoDateSchema, today: isoDateSchema });

export type RecurringRuleCreateInput = z.infer<typeof recurringRuleCreateSchema>;
export type RecurringRuleUpdateInput = z.infer<typeof recurringRuleUpdateSchema>;
export type RecurringRule = z.infer<typeof recurringRuleSchema>;
export type RecurringPendingQuery = z.infer<typeof recurringPendingQuerySchema>;
export type RecurringPending = z.infer<typeof recurringPendingSchema>;
export type RecurringConfirmInput = z.infer<typeof recurringConfirmSchema>;
export type RecurringDismissInput = z.infer<typeof recurringDismissSchema>;

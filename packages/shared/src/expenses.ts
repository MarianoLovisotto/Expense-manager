import { z } from "zod";
import { isoDateSchema, yearMonthSchema } from "./dates.js";

export const EXPENSE_DESCRIPTION_MAX_LENGTH = 100;

/**
 * Normalizes a description to look up its category rule: "  Uber   EATS " → "uber eats".
 * Lives in shared because the API (when saving rules) and the front end (when preselecting the
 * category as the user types) must normalize exactly the same way.
 */
export function normalizeDescription(description: string) {
  return description.trim().replace(/\s+/g, " ").toLowerCase();
}

// Amounts travel as strings with a dot and up to 2 decimals ("1500", "1500.5", "1500.50").
// They never become a JS number, so there are no float errors: Postgres receives the exact text
// and stores it as numeric(12,2). Up to 10 integer digits, the limit of numeric(12,2).
const AMOUNT_RE = /^\d{1,10}(\.\d{1,2})?$/;

// Validation messages are UI text, so they stay in Spanish.
export const amountSchema = z
  .string()
  .trim()
  .regex(AMOUNT_RE, "Ingresá un monto válido, con hasta 2 decimales")
  // Without converting to a number: "0", "0.0" and "0.00" are the only strings with no 1-9 digit.
  .refine((amount) => /[1-9]/.test(amount), "El monto tiene que ser mayor a 0");

export const expenseDescriptionSchema = z
  .string()
  .trim()
  .min(1, "Ingresá una descripción")
  .max(EXPENSE_DESCRIPTION_MAX_LENGTH, `Máximo ${EXPENSE_DESCRIPTION_MAX_LENGTH} caracteres`);

// POST /api/expenses. Without categoryId, the API applies the description's rule or, if there's
// none, the fallback category.
export const expenseCreateSchema = z.object({
  description: expenseDescriptionSchema,
  amount: amountSchema,
  date: isoDateSchema,
  categoryId: z.uuid().optional(),
});

// PATCH /api/expenses/:id: any subset of the fields, but at least one.
export const expenseUpdateSchema = z
  .object({
    description: expenseDescriptionSchema,
    amount: amountSchema,
    date: isoDateSchema,
    categoryId: z.uuid(),
  })
  .partial()
  .refine((patch) => Object.values(patch).some((value) => value !== undefined), {
    message: "Nothing to update",
  });

// GET /api/expenses?date=YYYY-MM-DD or ?month=YYYY-MM: exactly one of the two.
// Query params aren't typed by the user, so this message is for developers.
export const expenseListQuerySchema = z
  .object({ date: isoDateSchema.optional(), month: yearMonthSchema.optional() })
  .refine((query) => (query.date === undefined) !== (query.month === undefined), {
    message: "Provide exactly one of date or month",
  });

export const expenseSchema = z.object({
  id: z.uuid(),
  description: z.string(),
  amount: z.string(),
  date: z.string(),
  categoryId: z.uuid(),
});

// GET /api/category-rules: description (normalized) → last category the user chose for it.
export const categoryRuleSchema = z.object({
  normalizedName: z.string(),
  categoryId: z.uuid(),
});

export type ExpenseCreateInput = z.infer<typeof expenseCreateSchema>;
export type ExpenseUpdateInput = z.infer<typeof expenseUpdateSchema>;
export type ExpenseListQuery = z.infer<typeof expenseListQuerySchema>;
export type Expense = z.infer<typeof expenseSchema>;
export type CategoryRule = z.infer<typeof categoryRuleSchema>;

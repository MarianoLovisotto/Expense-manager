import { z } from "zod";

export const CATEGORY_NAME_MAX_LENGTH = 40;

// Validation messages are UI text, so they stay in Spanish.
export const categoryNameSchema = z
  .string()
  .trim()
  .min(1, "Ingresá un nombre")
  .max(CATEGORY_NAME_MAX_LENGTH, `Máximo ${CATEGORY_NAME_MAX_LENGTH} caracteres`);

// Body for creating and renaming a category.
export const categoryInputSchema = z.object({ name: categoryNameSchema });

// DELETE /api/categories/:id?moveTo=<id>
export const deleteCategoryQuerySchema = z.object({ moveTo: z.uuid().optional() });

export const categorySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  color: z.string().nullable(),
  isFallback: z.boolean(),
});

// `details` of the 409 CATEGORY_HAS_EXPENSES error: what has to be moved before deleting.
export const categoryHasExpensesDetailsSchema = z.object({
  expenseCount: z.number().int(),
  // Visible recurring rules that use the category (hidden ones never block a deletion).
  recurringRuleCount: z.number().int().default(0),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
export type Category = z.infer<typeof categorySchema>;
export type CategoryHasExpensesDetails = z.infer<typeof categoryHasExpensesDetailsSchema>;

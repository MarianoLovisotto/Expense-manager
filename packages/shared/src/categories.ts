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

export type CategoryInput = z.infer<typeof categoryInputSchema>;
export type Category = z.infer<typeof categorySchema>;

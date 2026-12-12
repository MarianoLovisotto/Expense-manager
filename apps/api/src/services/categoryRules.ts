import { normalizeDescription } from "@expense-manager/shared";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { categoryRules } from "../db/schema/index.js";

export function listCategoryRules(userId: string) {
  return db
    .select({ normalizedName: categoryRules.normalizedName, categoryId: categoryRules.categoryId })
    .from(categoryRules)
    .where(eq(categoryRules.userId, userId));
}

/**
 * Pieces of the rule upsert "this description → this category". The last explicit choice wins:
 * if a rule already exists for the description, its category is replaced (in v1 the rule was only
 * saved the first time and could never be corrected).
 *
 * Returns the pieces instead of running the query so the caller can build it with whatever it's
 * using (`db` inside a batch or `tx` inside a transaction).
 */
export function ruleUpsert(userId: string, description: string, categoryId: string) {
  return {
    values: { userId, normalizedName: normalizeDescription(description), categoryId },
    onConflict: {
      target: [categoryRules.userId, categoryRules.normalizedName],
      set: { categoryId },
    },
  };
}

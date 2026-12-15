import {
  monthRange,
  normalizeDescription,
  type ExpenseCreateInput,
  type ExpenseListQuery,
  type ExpenseUpdateInput,
} from "@expense-manager/shared";
import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { db, txDb } from "../db/index.js";
import { getPgError, PG_ERROR } from "../db/errors.js";
import { categories, categoryRules, expenses } from "../db/schema/index.js";
import { HttpError } from "../middleware/errors.js";
import { ensureDefaultCategories } from "./categories.js";
import { ruleUpsert } from "./categoryRules.js";

export const expenseColumns = {
  id: expenses.id,
  description: expenses.description,
  amount: expenses.amount,
  date: expenses.date,
  categoryId: expenses.categoryId,
};

const ownedBy = (userId: string, id: string) =>
  and(eq(expenses.id, id), eq(expenses.userId, userId));

const notFoundError = () => new HttpError(404, "EXPENSE_NOT_FOUND", "Expense not found");

// The composite foreign keys reject a category that doesn't exist or belongs to another user.
// Both cases get the same answer, so the API doesn't reveal other users' category ids.
function isInvalidCategory(error: unknown) {
  const { code, constraint } = getPgError(error);
  return (
    code === PG_ERROR.FOREIGN_KEY_VIOLATION &&
    (constraint === "expenses_category_fk" || constraint === "category_rules_category_fk")
  );
}

const invalidCategoryError = () =>
  new HttpError(400, "INVALID_CATEGORY", "Category not found for this user");

function firstRow<T>(rows: T[]) {
  const [row] = rows;
  if (!row) throw new Error("Query returned no rows");
  return row;
}

// Dates are compared as "YYYY-MM-DD" strings against a DATE column: no time zone is involved.
function dateFilter(query: ExpenseListQuery) {
  if (query.month) {
    // Half-open range [start, end): no need to know the month's last day.
    const { start, end } = monthRange(query.month);
    return and(gte(expenses.date, start), lt(expenses.date, end));
  }
  if (query.date) return eq(expenses.date, query.date);
  // expenseListQuerySchema guarantees exactly one of the two.
  throw new Error("listExpenses needs a date or a month");
}

export function listExpenses(userId: string, query: ExpenseListQuery) {
  return db
    .select(expenseColumns)
    .from(expenses)
    .where(and(eq(expenses.userId, userId), dateFilter(query)))
    .orderBy(asc(expenses.date), asc(expenses.id));
}

export async function createExpense(userId: string, input: ExpenseCreateInput) {
  try {
    return input.categoryId
      ? await createWithCategory(userId, { ...input, categoryId: input.categoryId })
      : await createWithAutoCategory(userId, input);
  } catch (error) {
    if (isInvalidCategory(error)) throw invalidCategoryError();
    throw error;
  }
}

/**
 * The user chose the category: save the expense and remember the choice for that description.
 * `db.batch` sends both statements in one HTTP request and runs them in a single transaction:
 * either both apply or neither does. A batch fits here because both statements are known up
 * front; when one depends on another's result, an interactive transaction is needed (see update).
 */
async function createWithCategory(
  userId: string,
  { description, amount, date, categoryId }: ExpenseCreateInput & { categoryId: string },
) {
  const rule = ruleUpsert(userId, description, categoryId);
  const [inserted] = await db.batch([
    db
      .insert(expenses)
      .values({ userId, description, amount, date, categoryId })
      .returning(expenseColumns),
    db.insert(categoryRules).values(rule.values).onConflictDoUpdate(rule.onConflict),
  ]);
  return firstRow(inserted);
}

/**
 * No category: use the description's rule or, if there's none, the fallback category. Resolved
 * inside the INSERT itself (COALESCE of two subqueries), so there's no gap between "look up the
 * category" and "insert" in which the rule or the category could change. No rule is saved: the
 * user didn't choose anything.
 */
async function createWithAutoCategory(
  userId: string,
  { description, amount, date }: ExpenseCreateInput,
) {
  const resolvedCategoryId = sql<string>`coalesce(
    (select ${categoryRules.categoryId} from ${categoryRules}
      where ${categoryRules.userId} = ${userId}
        and ${categoryRules.normalizedName} = ${normalizeDescription(description)}),
    (select ${categories.id} from ${categories}
      where ${categories.userId} = ${userId} and ${categories.isFallback})
  )`;
  const insert = () =>
    db
      .insert(expenses)
      .values({ userId, description, amount, date, categoryId: resolvedCategoryId })
      .returning(expenseColumns);

  try {
    return firstRow(await insert());
  } catch (error) {
    // NULL category: the user has no fallback (the sign-up hook failed and nothing has repaired
    // it yet). Create the default categories and try once more.
    if (getPgError(error).code !== PG_ERROR.NOT_NULL_VIOLATION) throw error;
    await ensureDefaultCategories(userId);
    return firstRow(await insert());
  }
}

export async function updateExpense(userId: string, id: string, patch: ExpenseUpdateInput) {
  try {
    if (patch.categoryId === undefined) {
      const [expense] = await db
        .update(expenses)
        .set(patch)
        .where(ownedBy(userId, id))
        .returning(expenseColumns);
      if (!expense) throw notFoundError();
      return expense;
    }

    // Choosing a category is an explicit choice, so the rule is updated too. The rule needs the
    // expense's description, which may not be in the patch, so it's taken from the updated row:
    // the second statement depends on the first one's result, and that needs an interactive
    // transaction (the node-postgres pool), not a batch.
    return await txDb.transaction(async (tx) => {
      const [expense] = await tx
        .update(expenses)
        .set(patch)
        .where(ownedBy(userId, id))
        .returning(expenseColumns);
      if (!expense) throw notFoundError();

      const rule = ruleUpsert(userId, expense.description, expense.categoryId);
      await tx.insert(categoryRules).values(rule.values).onConflictDoUpdate(rule.onConflict);
      return expense;
    });
  } catch (error) {
    if (isInvalidCategory(error)) throw invalidCategoryError();
    throw error;
  }
}

export async function deleteExpense(userId: string, id: string) {
  const deleted = await db
    .delete(expenses)
    .where(ownedBy(userId, id))
    .returning({ id: expenses.id });
  if (deleted.length === 0) throw notFoundError();
}

import { DEMO_LIFETIME_HOURS, normalizeDescription, type IsoDate } from "@expense-manager/shared";
import { and, eq, lt } from "drizzle-orm";
import { db, txDb } from "../db/index.js";
import { categories, categoryRules, expenses, user } from "../db/schema/index.js";
import { HttpError } from "../middleware/errors.js";
import { DEFAULT_CATEGORIES } from "./categories.js";
import { buildDemoExpenses, DEMO_EXTRA_CATEGORIES } from "./demoData.js";

/**
 * Most demo accounts alive at once. A demo is a few KB (about 90 expenses), so this is not about
 * space: it stops a script from filling the database by creating demos in a loop.
 */
export const MAX_ACTIVE_DEMOS = 200;

/**
 * Deletes the demo accounts older than DEMO_LIFETIME_HOURS. Their sessions, categories, expenses
 * and rules go with them (ON DELETE CASCADE), and a visitor still on one gets a 401 on the next
 * request. created_at is an instant, so a JS Date is right here (unlike expense dates).
 */
export async function deleteExpiredDemos(now = new Date()) {
  const cutoff = new Date(now.getTime() - DEMO_LIFETIME_HOURS * 60 * 60 * 1000);
  await db.delete(user).where(and(eq(user.isAnonymous, true), lt(user.createdAt, cutoff)));
}

/**
 * Runs before each new demo: deletes the expired ones and checks the cap. The check and the
 * creation are separate statements, so a burst of concurrent requests can pass the cap by a few.
 * That's fine for a cap meant to stop abuse, not to count exactly.
 */
export async function hasDemoCapacity(max = MAX_ACTIVE_DEMOS) {
  await deleteExpiredDemos();
  return (await db.$count(user, eq(user.isAnonymous, true))) < max;
}

/**
 * Fills a demo account with sample data dated around `today` (the visitor's date): the extra
 * categories, the expenses and one category rule per description, so autocategorization works
 * while the visitor tries the form.
 *
 * Runs in one interactive transaction: everything is saved or nothing is. It is idempotent: an
 * account that already has expenses is left as it is, so a retried request doesn't duplicate data.
 */
export async function seedDemo(userId: string, today: IsoDate) {
  await txDb.transaction(async (tx) => {
    // FOR UPDATE locks the user row: two seed requests for the same account run one after the
    // other, and the second one finds the first one's expenses and stops.
    const [owner] = await tx
      .select({ isAnonymous: user.isAnonymous })
      .from(user)
      .where(eq(user.id, userId))
      .for("update");
    if (!owner?.isAnonymous) {
      throw new HttpError(403, "NOT_A_DEMO_ACCOUNT", "Only demo accounts can load sample data");
    }

    const [existing] = await tx
      .select({ id: expenses.id })
      .from(expenses)
      .where(eq(expenses.userId, userId))
      .limit(1);
    if (existing) return;

    // The defaults normally exist already (sign-up hook); ON CONFLICT skips them. One statement
    // in this order keeps the extras after the defaults (UUIDv7 ids follow insertion order), so
    // each category keeps the same color as in a regular account.
    await tx
      .insert(categories)
      .values([
        ...DEFAULT_CATEGORIES.map((category) => ({ userId, ...category })),
        ...DEMO_EXTRA_CATEGORIES.map((name) => ({ userId, name })),
      ])
      .onConflictDoNothing();

    const rows = await tx
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(eq(categories.userId, userId));
    const idOf = new Map(rows.map((row) => [row.name, row.id]));
    const categoryId = (name: string) => {
      const id = idOf.get(name);
      if (!id) throw new Error(`Demo category missing: ${name}`);
      return id;
    };

    const sample = buildDemoExpenses(today);
    // Today might be the 1st with nothing dated yet in the current month, but the two previous
    // months always have expenses, so the list is never empty.
    await tx.insert(expenses).values(
      sample.map(({ description, amount, date, category }) => ({
        userId,
        description,
        amount,
        date,
        categoryId: categoryId(category),
      })),
    );

    const rules = new Map(
      sample.map(({ description, category }) => [
        normalizeDescription(description),
        categoryId(category),
      ]),
    );
    await tx
      .insert(categoryRules)
      .values(
        [...rules].map(([normalizedName, id]) => ({ userId, normalizedName, categoryId: id })),
      );
  });
}

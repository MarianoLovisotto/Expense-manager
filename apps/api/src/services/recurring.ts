import {
  addDays,
  type IsoDate,
  type RecurringConfirmInput,
  type RecurringDismissInput,
  type RecurringPending,
  type RecurringRuleCreateInput,
  type RecurringRuleUpdateInput,
} from "@expense-manager/shared";
import { and, asc, eq, isNull, sql, type SQL } from "drizzle-orm";
import { db, txDb } from "../db/index.js";
import { getPgError, PG_ERROR } from "../db/errors.js";
import { expenses, recurringOccurrences, recurringRules } from "../db/schema/index.js";
import { HttpError } from "../middleware/errors.js";
import { expenseColumns } from "./expenses.js";

/*
 * Recurring expenses. See docs/plan-v2.md, section 10 ("Gastos recurrentes").
 *
 * Pending items aren't stored: they're the scheduled dates of each rule up to the client's today,
 * minus the dates already resolved in recurring_occurrences. Everything date-related is done in
 * SQL on DATE values, with one definition of "the rule is scheduled on this day" shared by the
 * pending list and by the checks on confirm and dismiss, so the two can never disagree.
 */

type Tx = Parameters<Parameters<typeof txDb.transaction>[0]>[0];

const ruleColumns = {
  id: recurringRules.id,
  description: recurringRules.description,
  amount: recurringRules.amount,
  categoryId: recurringRules.categoryId,
  frequency: recurringRules.frequency,
  day: recurringRules.day,
  startDate: recurringRules.startDate,
  // Any resolved date, confirmed or dismissed. Once a rule has one, changing its schedule in
  // place would leave those dates off the new schedule and bring back already resolved items.
  hasHistory: sql<boolean>`exists (
    select 1 from ${recurringOccurrences}
    where ${recurringOccurrences.ruleId} = ${recurringRules.id}
  )`,
};

/** Rules the user sees and edits: not deleted (archived) and not replaced by a schedule change. */
export const isVisibleRule: SQL = sql`(${recurringRules.archivedAt} is null and ${recurringRules.endDate} is null)`;

const ownedBy = (userId: string, id: string) =>
  and(eq(recurringRules.id, id), eq(recurringRules.userId, userId));

const notFoundError = () =>
  new HttpError(404, "RECURRING_RULE_NOT_FOUND", "Recurring rule not found");

// Same answer for a category that doesn't exist and one of another user (see expenses).
function isInvalidCategory(error: unknown) {
  const { code, constraint } = getPgError(error);
  return code === PG_ERROR.FOREIGN_KEY_VIOLATION && constraint === "recurring_rules_category_fk";
}

const invalidCategoryError = () =>
  new HttpError(400, "INVALID_CATEGORY", "Category not found for this user");

/**
 * True when the rule is scheduled on `day` (a DATE expression), for the rule in the current row:
 * - weekly: the ISO weekday matches;
 * - monthly: the day of the month matches, or it's the month's last day and the rule's day
 *   doesn't exist in that month (the 31st falls on Feb 28 or 29).
 * Never before the rule's start date.
 */
function isScheduledOn(day: SQL) {
  const lastDayOfMonth = sql`extract(day from (date_trunc('month', ${day}) + interval '1 month - 1 day'))`;
  return sql`(${day} >= ${recurringRules.startDate} and case ${recurringRules.frequency}
    when 'weekly' then extract(isodow from ${day}) = ${recurringRules.day}
    else extract(day from ${day}) = least(${recurringRules.day}, ${lastDayOfMonth})
  end)`;
}

export function listRules(userId: string) {
  return db
    .select(ruleColumns)
    .from(recurringRules)
    .where(and(eq(recurringRules.userId, userId), isVisibleRule))
    .orderBy(asc(recurringRules.description), asc(recurringRules.id));
}

export async function createRule(userId: string, input: RecurringRuleCreateInput) {
  try {
    const [rule] = await db
      .insert(recurringRules)
      .values({ userId, ...input })
      .returning(ruleColumns);
    if (!rule) throw new Error("Insert returned no rows");
    return rule;
  } catch (error) {
    if (isInvalidCategory(error)) throw invalidCategoryError();
    throw error;
  }
}

/**
 * Locks a visible rule of the user for the rest of the transaction. Confirming, dismissing,
 * editing and deleting all start here, so they run one after the other for the same rule: a
 * confirmation can't slip in between "does it have history?" and "delete it".
 */
async function lockRule(tx: Tx, userId: string, id: string, extra?: SQL) {
  const [rule] = await tx
    .select({ ...ruleColumns, endDate: recurringRules.endDate })
    .from(recurringRules)
    .where(and(ownedBy(userId, id), isNull(recurringRules.archivedAt), extra))
    .for("update");
  if (!rule) throw notFoundError();
  return rule;
}

/**
 * Edits a rule. Amount, description and category change the same rule and only affect pending
 * items (confirmed expenses are independent). A schedule change (frequency or day) on a rule
 * with history applies from tomorrow on, never before: today's date stays with the old schedule,
 * which ends today and keeps its pending items, and a new rule starts tomorrow. Without history
 * there's nothing to protect, so the rule is edited in place.
 */
export async function updateRule(userId: string, id: string, patch: RecurringRuleUpdateInput) {
  const { today, ...fields } = patch;
  try {
    return await txDb.transaction(async (tx) => {
      const rule = await lockRule(tx, userId, id, isNull(recurringRules.endDate));

      const scheduleChanged =
        (fields.frequency !== undefined &&
          (fields.frequency !== rule.frequency || fields.day !== rule.day)) ||
        (fields.startDate !== undefined && fields.startDate !== rule.startDate);

      if (!scheduleChanged || !rule.hasHistory) {
        const [updated] = await tx
          .update(recurringRules)
          .set(fields)
          .where(eq(recurringRules.id, id))
          .returning(ruleColumns);
        if (!updated) throw notFoundError();
        return updated;
      }

      // The start date is where the history begins: with resolved dates it can't move.
      if (fields.startDate !== undefined && fields.startDate !== rule.startDate) {
        throw new HttpError(
          409,
          "RECURRING_START_LOCKED",
          "The start date of a rule with history cannot change",
        );
      }

      await tx.update(recurringRules).set({ endDate: today }).where(eq(recurringRules.id, id));
      const [replacement] = await tx
        .insert(recurringRules)
        .values({
          userId,
          description: fields.description ?? rule.description,
          amount: fields.amount ?? rule.amount,
          categoryId: fields.categoryId ?? rule.categoryId,
          frequency: fields.frequency ?? rule.frequency,
          day: fields.day ?? rule.day,
          startDate: addDays(today, 1),
        })
        .returning(ruleColumns);
      if (!replacement) throw new Error("Insert returned no rows");
      return replacement;
    });
  } catch (error) {
    if (isInvalidCategory(error)) throw invalidCategoryError();
    throw error;
  }
}

/**
 * Deletes a rule. With confirmed expenses it's archived instead: hidden and no more pending items,
 * but those expenses stay linked to it (the variable average needs to know they were recurring).
 * Without them there's no history to keep, so it's deleted for real (with its dismissals).
 */
export async function deleteRule(userId: string, id: string) {
  await txDb.transaction(async (tx) => {
    await lockRule(tx, userId, id);
    const confirmed = await tx.$count(
      recurringOccurrences,
      and(eq(recurringOccurrences.ruleId, id), eq(recurringOccurrences.status, "confirmed")),
    );
    if (confirmed > 0) {
      await tx
        .update(recurringRules)
        .set({ archivedAt: sql`now()` })
        .where(eq(recurringRules.id, id));
    } else {
      await tx.delete(recurringRules).where(eq(recurringRules.id, id));
    }
  });
}

/**
 * Pending items of every rule that isn't archived, oldest first: each day from the rule's start
 * to today (or to its end date, if a schedule change replaced it) on which it's scheduled and that
 * isn't resolved yet. A rule started long ago shows everything that piled up: that money was
 * really spent.
 */
export async function listPending(userId: string, today: IsoDate) {
  const day = sql`d.day`;
  const result = await db.execute(sql`
    select ${recurringRules.id} as "ruleId", ${day}::text as "date",
           ${recurringRules.description} as "description",
           ${recurringRules.amount}::text as "amount",
           ${recurringRules.categoryId} as "categoryId"
    from ${recurringRules}
    cross join lateral (
      select gs::date as day
      from generate_series(
        ${recurringRules.startDate},
        least(coalesce(${recurringRules.endDate}, ${today}::date), ${today}::date),
        interval '1 day'
      ) as gs
    ) as d
    where ${recurringRules.userId} = ${userId}
      and ${recurringRules.archivedAt} is null
      and ${isScheduledOn(day)}
      and not exists (
        select 1 from ${recurringOccurrences}
        where ${recurringOccurrences.ruleId} = ${recurringRules.id}
          and ${recurringOccurrences.date} = ${day}
      )
    order by ${day}, ${recurringRules.id}
  `);
  return result.rows as RecurringPending[];
}

/**
 * Locks the rule and checks that `date` is one of its pending dates: scheduled, not in the future,
 * not after the rule's end. Whether it's already resolved is left to the primary key of
 * recurring_occurrences, which rejects a second resolution even under concurrent requests.
 */
async function lockPendingDate(
  tx: Tx,
  userId: string,
  id: string,
  { date, today }: { date: IsoDate; today: IsoDate },
) {
  const scheduled = isScheduledOn(sql`${date}::date`);
  const rule = await lockRule(tx, userId, id);
  const [check] = await tx
    .select({ scheduled: sql<boolean>`${scheduled}` })
    .from(recurringRules)
    .where(eq(recurringRules.id, id));
  const notDue = date > today || (rule.endDate !== null && date > rule.endDate);
  if (!check?.scheduled || notDue) {
    throw new HttpError(
      400,
      "RECURRING_DATE_NOT_PENDING",
      "That date is not a pending date of this rule",
    );
  }
  return rule;
}

function isAlreadyResolved(error: unknown) {
  const { code, constraint } = getPgError(error);
  return code === PG_ERROR.UNIQUE_VIOLATION && constraint === "recurring_occurrences_pk";
}

const alreadyResolvedError = () =>
  new HttpError(409, "RECURRING_ALREADY_RESOLVED", "That date was already confirmed or dismissed");

/**
 * Confirms a pending item: creates the expense (with the rule's category and the estimated amount,
 * unless corrected) and records the date as confirmed, in one transaction. From then on it's a
 * regular expense, edited like any other. No category rule is saved: the user didn't pick one.
 */
export async function confirmPending(userId: string, id: string, input: RecurringConfirmInput) {
  try {
    return await txDb.transaction(async (tx) => {
      const rule = await lockPendingDate(tx, userId, id, input);
      const [expense] = await tx
        .insert(expenses)
        .values({
          userId,
          description: rule.description,
          amount: input.amount ?? rule.amount,
          date: input.date,
          categoryId: rule.categoryId,
        })
        .returning(expenseColumns);
      if (!expense) throw new Error("Insert returned no rows");
      await tx
        .insert(recurringOccurrences)
        .values({ ruleId: id, date: input.date, status: "confirmed", expenseId: expense.id });
      return expense;
    });
  } catch (error) {
    if (isAlreadyResolved(error)) throw alreadyResolvedError();
    throw error;
  }
}

/** Dismisses a pending item: recorded, so it doesn't come back on the next query. */
export async function dismissPending(userId: string, id: string, input: RecurringDismissInput) {
  try {
    await txDb.transaction(async (tx) => {
      await lockPendingDate(tx, userId, id, input);
      await tx
        .insert(recurringOccurrences)
        .values({ ruleId: id, date: input.date, status: "dismissed" });
    });
  } catch (error) {
    if (isAlreadyResolved(error)) throw alreadyResolvedError();
    throw error;
  }
}

import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth.js";

// UUIDv7 (Postgres 18+): starts with a timestamp, so ids are generated in order
// and the primary key index stays compact. See docs/plan-v2.md, section 10.
const uuidV7PrimaryKey = () =>
  uuid("id")
    .primaryKey()
    .default(sql`uuidv7()`);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const categories = pgTable(
  "categories",
  {
    id: uuidV7PrimaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color"),
    // The catch-all category ("Otros" by default): it cannot be deleted and receives expenses
    // with no category and no matching rule. Identified by this flag, not by its name, so the
    // user can rename it (and it survives translations).
    isFallback: boolean("is_fallback").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    // Case-insensitive: "Comida", "comida" and "COMIDA" are the same category.
    // The name is still stored exactly as the user typed it.
    uniqueIndex("categories_user_id_lower_name_unique").on(t.userId, sql`lower(${t.name})`),
    // At most one fallback category per user (partial unique index).
    uniqueIndex("categories_one_fallback_per_user")
      .on(t.userId)
      .where(sql`${t.isFallback}`),
    // Required by the composite foreign keys in expenses and category_rules (see below).
    unique("categories_id_user_id_unique").on(t.id, t.userId),
  ],
);

export const expenses = pgTable(
  "expenses",
  {
    id: uuidV7PrimaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    // numeric, not float: exact. Drizzle returns it as a string.
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    // Calendar date, not an instant: travels as "YYYY-MM-DD" end to end.
    date: date("date", { mode: "string" }).notNull(),
    categoryId: uuid("category_id").notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check("expenses_amount_positive", sql`${t.amount} > 0`),
    // Composite foreign key: an expense can only reference a category of the SAME user.
    // The database enforces isolation between users even if a service forgets to check it.
    foreignKey({
      name: "expenses_category_fk",
      columns: [t.categoryId, t.userId],
      foreignColumns: [categories.id, categories.userId],
    }).onDelete("restrict"),
    index("expenses_user_id_date_idx").on(t.userId, t.date),
    index("expenses_category_id_idx").on(t.categoryId),
  ],
);

/**
 * A recurring expense ("rent, on the 10th of every month"). It generates scheduled dates; each
 * date that has arrived and that the user hasn't resolved yet is a pending item. Pending items
 * aren't stored: they're computed when queried. See docs/plan-v2.md, section 10.
 */
export const recurringRules = pgTable(
  "recurring_rules",
  {
    id: uuidV7PrimaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    // Estimated amount: the one a pending item is confirmed with unless the user corrects it.
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    categoryId: uuid("category_id").notNull(),
    // 'weekly' (day = ISO weekday, 1 = Monday ... 7 = Sunday) or 'monthly' (day of the month;
    // in a shorter month it falls on the last day). Text with a check, not a Postgres enum:
    // adding a value later is a plain migration.
    frequency: text("frequency", { enum: ["weekly", "monthly"] }).notNull(),
    day: integer("day").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    // Set when a schedule change replaces this rule: it stops generating dates after it, but
    // its pending items up to that date still show up (those expenses really happened).
    endDate: date("end_date", { mode: "string" }),
    // Set when the user deletes a rule that has confirmed expenses: hidden, no more pending
    // items, and its history stays linked to those expenses (for the variable average).
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    check("recurring_rules_amount_positive", sql`${t.amount} > 0`),
    check(
      "recurring_rules_schedule_valid",
      sql`(${t.frequency} = 'weekly' and ${t.day} between 1 and 7)
        or (${t.frequency} = 'monthly' and ${t.day} between 1 and 31)`,
    ),
    // Same isolation as expenses: a rule can only use a category of the same user. RESTRICT,
    // so deleting a category goes through the same "move it first" flow as its expenses.
    foreignKey({
      name: "recurring_rules_category_fk",
      columns: [t.categoryId, t.userId],
      foreignColumns: [categories.id, categories.userId],
    }).onDelete("restrict"),
    index("recurring_rules_user_id_idx").on(t.userId),
    index("recurring_rules_category_id_idx").on(t.categoryId),
  ],
);

/**
 * The dates of a rule that the user already resolved: confirmed (an expense was created) or
 * dismissed. Dismissals are stored too, or the pending item would come back on every query.
 */
export const recurringOccurrences = pgTable(
  "recurring_occurrences",
  {
    ruleId: uuid("rule_id")
      .notNull()
      .references(() => recurringRules.id, { onDelete: "cascade" }),
    // The scheduled date, even if the confirmed expense is later moved to another day.
    date: date("date", { mode: "string" }).notNull(),
    status: text("status", { enum: ["confirmed", "dismissed"] }).notNull(),
    // SET NULL: if the user deletes the expense, the date stays resolved and doesn't reappear.
    expenseId: uuid("expense_id").references(() => expenses.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    // One resolution per rule and date: two quick clicks on "Confirmar" can't create two rents.
    primaryKey({ name: "recurring_occurrences_pk", columns: [t.ruleId, t.date] }),
    check("recurring_occurrences_status_valid", sql`${t.status} in ('confirmed', 'dismissed')`),
    // Postgres doesn't index foreign keys: without this, deleting any expense would scan the
    // whole table to apply the SET NULL.
    index("recurring_occurrences_expense_id_idx").on(t.expenseId),
  ],
);

// Formerly knownExpenses in v1: remembers which category the user chose for each description.
export const categoryRules = pgTable(
  "category_rules",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // lowercase + trim
    normalizedName: text("normalized_name").notNull(),
    categoryId: uuid("category_id").notNull(),
  },
  (t) => [
    primaryKey({ name: "category_rules_pk", columns: [t.userId, t.normalizedName] }),
    foreignKey({
      name: "category_rules_category_fk",
      columns: [t.categoryId, t.userId],
      foreignColumns: [categories.id, categories.userId],
    }).onDelete("cascade"),
    index("category_rules_category_id_idx").on(t.categoryId),
  ],
);

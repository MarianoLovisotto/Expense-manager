import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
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

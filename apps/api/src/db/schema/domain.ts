import { sql } from "drizzle-orm";
import {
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
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

// UUIDv7 (Postgres 18+): empieza con un timestamp, así que los ids se generan en orden
// y el índice de la clave primaria se mantiene compacto. Ver docs/plan-v2.md, sección 10.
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
    createdAt: createdAt(),
  },
  (t) => [
    unique("categories_user_id_name_unique").on(t.userId, t.name),
    // Lo exigen las claves foráneas compuestas de expenses y category_rules (ver más abajo).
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
    // numeric y no float: exacto. Drizzle lo devuelve como string.
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    // Fecha de calendario, no instante: viaja como "YYYY-MM-DD" de punta a punta.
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
    // Clave foránea compuesta: el gasto solo puede apuntar a una categoría del MISMO usuario.
    // La base garantiza el aislamiento entre usuarios aunque un servicio se olvide de chequearlo.
    foreignKey({
      name: "expenses_category_fk",
      columns: [t.categoryId, t.userId],
      foreignColumns: [categories.id, categories.userId],
    }).onDelete("restrict"),
    index("expenses_user_id_date_idx").on(t.userId, t.date),
    index("expenses_category_id_idx").on(t.categoryId),
  ],
);

// Ex knownExpenses de la v1: recuerda en qué categoría puso el usuario cada descripción.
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

import { asc, eq } from "drizzle-orm";
import { db } from "../db";
import { categories } from "../db/schema";

export const DEFAULT_CATEGORY_NAMES = [
  "Comida",
  "Transporte",
  "Servicios",
  "Entretenimiento",
  "Otros",
] as const;

/**
 * Crea las categorías por defecto del usuario. Es idempotente: si ya existen, no hace nada
 * (ON CONFLICT DO NOTHING sobre UNIQUE (user_id, name)), así que se puede llamar las veces
 * que haga falta. Se usa al registrarse y como reparación en listCategories.
 */
export async function ensureDefaultCategories(userId: string) {
  await db
    .insert(categories)
    .values(DEFAULT_CATEGORY_NAMES.map((name) => ({ userId, name })))
    .onConflictDoNothing({ target: [categories.userId, categories.name] });
}

export async function listCategories(userId: string) {
  const query = () =>
    db
      .select({ id: categories.id, name: categories.name, color: categories.color })
      .from(categories)
      .where(eq(categories.userId, userId))
      // Por id y no por created_at: las categorías por defecto se insertan en una sola sentencia
      // y comparten el mismo created_at. Los UUIDv7 que genera una conexión son estrictamente
      // crecientes, así que el id sí refleja el orden de inserción.
      .orderBy(asc(categories.id));

  const result = await query();
  if (result.length > 0) return result;

  // Reparación: si el hook del registro falló, el usuario quedó sin categorías.
  await ensureDefaultCategories(userId);
  return query();
}

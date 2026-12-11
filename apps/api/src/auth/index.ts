import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@expense-manager/shared";
import { betterAuth } from "better-auth";
import { txDb } from "../db";
import * as schema from "../db/schema";
import { env } from "../env";
import { ensureDefaultCategories } from "../services/categories";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  // Driver WebSocket + transaction: true → el registro (usuario, cuenta con la contraseña y
  // sesión) es atómico: o se crea todo o no se crea nada.
  database: drizzleAdapter(txDb, { provider: "pg", schema, transaction: true }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: PASSWORD_MIN_LENGTH,
    maxPasswordLength: PASSWORD_MAX_LENGTH,
  },
  databaseHooks: {
    user: {
      create: {
        // Corre DESPUÉS del commit del registro, fuera de la transacción (así funciona Better Auth).
        // Si falla, no se propaga el error: el usuario ya existe y el registro fue exitoso.
        // listCategories repara las categorías faltantes la próxima vez que se pidan.
        after: async (user) => {
          try {
            await ensureDefaultCategories(user.id);
          } catch (error) {
            console.error(`No se pudieron crear las categorías por defecto de ${user.id}`, error);
          }
        },
      },
    },
  },
});

export type AuthSession = typeof auth.$Infer.Session;

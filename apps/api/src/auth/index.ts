import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@expense-manager/shared";
import { betterAuth } from "better-auth";
import { txDb } from "../db/index.js";
import * as schema from "../db/schema/index.js";
import { env } from "../env.js";
import { ensureDefaultCategories } from "../services/categories.js";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  // TCP pool (node-postgres) + transaction: true → sign-up (user, account with the password and
  // session) is atomic: either everything is created or nothing is.
  database: drizzleAdapter(txDb, { provider: "pg", schema, transaction: true }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: PASSWORD_MIN_LENGTH,
    maxPasswordLength: PASSWORD_MAX_LENGTH,
  },
  databaseHooks: {
    user: {
      create: {
        // Runs AFTER the sign-up commit, outside the transaction (that's how Better Auth works).
        // If it fails, the error is not propagated: the user already exists and sign-up succeeded.
        // listCategories repairs missing categories the next time they are requested.
        after: async (user) => {
          try {
            await ensureDefaultCategories(user.id);
          } catch (error) {
            console.error(`Could not create default categories for user ${user.id}`, error);
          }
        },
      },
    },
  },
});

export type AuthSession = typeof auth.$Infer.Session;

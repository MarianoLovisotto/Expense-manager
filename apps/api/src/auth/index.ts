import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@expense-manager/shared";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { anonymous } from "better-auth/plugins";
import { txDb } from "../db/index.js";
import * as schema from "../db/schema/index.js";
import { env } from "../env.js";
import { ensureDefaultCategories } from "../services/categories.js";
import { hasDemoCapacity } from "../services/demo.js";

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
  // Demo accounts: POST /api/auth/sign-in/anonymous creates a user flagged isAnonymous, with an
  // email nobody owns (".invalid" is reserved, RFC 2606) and no password, and signs it in like any
  // other login (origin check, rate limit, httpOnly cookie). POST /api/demo/seed then fills it with
  // sample data. See docs/plan-v2.md, section 10, "Usuario demo".
  plugins: [anonymous({ emailDomainName: "demo.invalid", generateName: () => "Demo" })],
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/anonymous") return;
      // Every new demo first deletes the expired ones, so cleanup needs no scheduled job. Then a
      // global cap: a rate limit kept in memory would count per serverless instance, while the
      // database count holds across all of them.
      if (!(await hasDemoCapacity())) {
        throw new APIError("SERVICE_UNAVAILABLE", {
          code: "DEMO_UNAVAILABLE",
          message: "Too many active demo accounts, try again later",
        });
      }
    }),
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

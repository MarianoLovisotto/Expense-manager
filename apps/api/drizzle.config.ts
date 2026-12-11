import { defineConfig } from "drizzle-kit";

// drizzle-kit runs outside the app, so it loads .env on its own.
process.loadEnvFile(".env");

// Migrations use the direct (unpooled) connection: PgBouncer in transaction mode can break
// operations that need to keep the session, such as a migration's locks.
const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) throw new Error("Missing DATABASE_URL_UNPOOLED in apps/api/.env");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "../../drizzle",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});

import { defineConfig } from "drizzle-kit";

// drizzle-kit corre fuera de la app, así que carga el .env por su cuenta.
process.loadEnvFile(".env");

// Las migraciones usan la conexión directa (sin pooling): PgBouncer, en modo transacción,
// puede romper operaciones que necesitan mantener la sesión, como los locks de una migración.
const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) throw new Error("Falta DATABASE_URL_UNPOOLED en apps/api/.env");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "../../drizzle",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});

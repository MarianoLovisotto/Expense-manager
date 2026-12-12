import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";
import { fileURLToPath } from "node:url";
import { loadTestEnv } from "./loadTestEnv.js";

/**
 * Runs once before the API tests: applies the committed migrations to the `test` branch, so its
 * schema always matches the code (locally and in CI) without a manual step. This only ever
 * targets the test branch: `dev` and `production` are still migrated by hand.
 */
export default async function setup() {
  loadTestEnv();
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set for the test branch");
  const migrationsFolder = fileURLToPath(new URL("../../../../drizzle", import.meta.url));
  await migrate(drizzle({ client: neon(url) }), { migrationsFolder });
}

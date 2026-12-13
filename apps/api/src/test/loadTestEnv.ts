import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Loads apps/api/.env.test (the Neon `test` branch). In CI there's no file: the variables come
 * from the workflow (repository secrets). Never falls back to .env, so the tests can't touch
 * the `dev` branch by accident.
 */
export function loadTestEnv() {
  const file = fileURLToPath(new URL("../../.env.test", import.meta.url));
  if (existsSync(file)) process.loadEnvFile(file);
  else if (!process.env.CI) {
    throw new Error(
      "apps/api/.env.test not found. Copy apps/api/.env.test.example and fill it in with the Neon `test` branch.",
    );
  }
  process.env.NODE_ENV = "test";
}

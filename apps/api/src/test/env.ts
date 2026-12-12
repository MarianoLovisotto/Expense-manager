import { afterAll } from "vitest";
import { loadTestEnv } from "./loadTestEnv";

// Setup file: runs in each test worker before the test files import the app (env.ts validates
// the variables at import time).
loadTestEnv();

// Close the WebSocket pool (txDb) so the worker can exit cleanly.
afterAll(async () => {
  const { txDb } = await import("../db");
  await txDb.$client.end();
});

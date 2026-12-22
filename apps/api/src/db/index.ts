import { performance } from "node:perf_hooks";
import { neon, neonConfig } from "@neondatabase/serverless";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool, type PoolClient } from "pg";
import { env } from "../env.js";
import { bindTimingRecorder, timed } from "../middleware/serverTiming.js";
import * as schema from "./schema/index.js";

// Server-Timing "db": each neon-http query (or db.batch) is one fetch, so timing the fetch
// times the query, network to Neon included.
neonConfig.fetchFunction = (...args: Parameters<typeof fetch>) => timed("db", () => fetch(...args));

// HTTP driver: each query is an independent HTTP request, with no open connection.
// The app uses it for almost everything, including db.batch (atomic, non-interactive).
// It does not support interactive transactions.
export const db = drizzleHttp({ client: neon(env.DATABASE_URL), schema });

// TCP pool (node-postgres): keeps connections open and supports interactive transactions.
// Only for what needs atomicity: Better Auth sign-up and operations such as deleting a
// category while moving its expenses. See docs/plan-v2.md, section 10.
// On Vercel Fluid compute one instance serves many requests and keeps this module-level pool;
// attachDatabasePool closes idle clients before the instance is suspended, so connections
// are not leaked. Outside Vercel it does nothing.
const pool = new Pool({ connectionString: env.DATABASE_URL });
// An idle connection can drop (for example, when Neon scales to zero). pg reports it as an
// "error" event on the pool, and an unhandled one would crash the process. The pool discards
// that client and opens a new one on the next query.
pool.on("error", (error) => {
  console.error("Idle Postgres client error", error);
});
// Server-Timing "pool": how long each request holds a connection, from checkout to release.
// It covers a whole transaction (or a single query) without wrapping every query. The request
// is captured at checkout: "release" can fire in the context of whichever request opened the
// connection, so recording there would credit the time to the wrong request.
const checkouts = new WeakMap<
  PoolClient,
  { start: number; record: (name: string, ms: number) => void }
>();
pool.on("acquire", (client) => {
  checkouts.set(client, { start: performance.now(), record: bindTimingRecorder() });
});
pool.on("release", (_error, client) => {
  const checkout = checkouts.get(client);
  checkouts.delete(client);
  checkout?.record("pool", performance.now() - checkout.start);
});
attachDatabasePool(pool);
export const txDb = drizzlePg({ client: pool, schema });

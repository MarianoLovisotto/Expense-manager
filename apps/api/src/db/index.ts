import { neon, Pool } from "@neondatabase/serverless";
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle as drizzleWs } from "drizzle-orm/neon-serverless";
import { env } from "../env";
import * as schema from "./schema";

// HTTP driver: each query is an independent HTTP request, with no open connection.
// The app uses it for almost everything. It does not support interactive transactions.
export const db = drizzleHttp({ client: neon(env.DATABASE_URL), schema });

// WebSocket driver: keeps open connections in a pool and supports full transactions.
// Only for what needs atomicity: Better Auth sign-up and operations such as
// deleting a category while moving its expenses. See docs/plan-v2.md, section 10.
const pool = new Pool({ connectionString: env.DATABASE_URL });
export const txDb = drizzleWs({ client: pool, schema });

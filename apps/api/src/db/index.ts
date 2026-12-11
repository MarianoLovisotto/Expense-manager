import { neon, Pool } from "@neondatabase/serverless";
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle as drizzleWs } from "drizzle-orm/neon-serverless";
import { env } from "../env";
import * as schema from "./schema";

// Driver HTTP: cada consulta es un request HTTP independiente, sin conexión abierta.
// Es el que usa la app para casi todo. No soporta transacciones interactivas.
export const db = drizzleHttp({ client: neon(env.DATABASE_URL), schema });

// Driver WebSocket: mantiene conexiones abiertas en un pool y soporta transacciones completas.
// Solo para lo que necesita atomicidad: el registro de Better Auth y operaciones como
// borrar una categoría moviendo sus gastos. Ver docs/plan-v2.md, sección 10.
const pool = new Pool({ connectionString: env.DATABASE_URL });
export const txDb = drizzleWs({ client: pool, schema });

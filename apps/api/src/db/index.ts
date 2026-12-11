import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { env } from "../env";
import * as schema from "./schema";

// Driver HTTP de Neon: cada consulta es un request HTTP independiente, sin conexión abierta.
// Ideal para serverless. No soporta transacciones interactivas (ver docs/plan-v2.md, sección 10).
const client = neon(env.DATABASE_URL);

export const db = drizzle({ client, schema });

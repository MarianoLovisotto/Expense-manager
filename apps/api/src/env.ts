import { z } from "zod";

// Valida las variables de entorno una sola vez, al arrancar.
// Si falta alguna o tiene un formato inválido, la app no arranca (fail fast)
// en lugar de fallar más tarde, en el primer request que la use.
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url(),
  // Firma las cookies y los tokens de Better Auth. Mínimo 32 caracteres aleatorios.
  BETTER_AUTH_SECRET: z.string().min(32),
  // Origen público desde el que el navegador llega a /api/auth: el del front, por el proxy o el rewrite.
  BETTER_AUTH_URL: z.url(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Variables de entorno inválidas:", z.flattenError(parsed.error).fieldErrors);
  throw new Error("Variables de entorno inválidas");
}

export const env = parsed.data;

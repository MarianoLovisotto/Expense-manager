import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { db } from "../db";

// Configuración mínima: por ahora solo la usa el CLI de Better Auth (`npm run auth:generate`)
// para generar el schema de sus tablas. El handler, el middleware y el resto de la configuración
// llegan en la Etapa 2.
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: { enabled: true },
});

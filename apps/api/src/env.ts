import { z } from "zod";

// Validates environment variables once, at startup.
// If one is missing or malformed, the app does not start (fail fast)
// instead of failing later, on the first request that uses it.
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url(),
  // Signs Better Auth cookies and tokens. At least 32 random characters.
  BETTER_AUTH_SECRET: z.string().min(32),
  // Public origin the browser uses to reach /api/auth: the front end's, via the proxy or the rewrite.
  BETTER_AUTH_URL: z.url(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", z.flattenError(parsed.error).fieldErrors);
  throw new Error("Invalid environment variables");
}

export const env = parsed.data;

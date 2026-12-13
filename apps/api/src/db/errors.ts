// Postgres error codes we translate into API errors.
// Full list: https://www.postgresql.org/docs/current/errcodes-appendix.html
export const PG_ERROR = {
  UNIQUE_VIOLATION: "23505",
  FOREIGN_KEY_VIOLATION: "23503",
  RESTRICT_VIOLATION: "23001",
  NOT_NULL_VIOLATION: "23502",
} as const;

type PgErrorInfo = { code: string | undefined; constraint: string | undefined };

// Drizzle wraps driver errors in DrizzleQueryError, with the original one in `cause`.
// Both drivers (neon-http and node-postgres) expose the Postgres `code` and the violated `constraint` name.
export function getPgError(error: unknown): PgErrorInfo {
  const source = error instanceof Error && error.cause ? error.cause : error;
  const { code, constraint } = (source ?? {}) as { code?: unknown; constraint?: unknown };
  return {
    code: typeof code === "string" ? code : undefined,
    constraint: typeof constraint === "string" ? constraint : undefined,
  };
}

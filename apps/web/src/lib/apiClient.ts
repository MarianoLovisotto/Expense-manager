import { apiErrorSchema } from "@expense-manager/shared";
import type { z } from "zod";

// Error thrown for any non-2xx response. `code` comes from our API's error format
// ({ error: { code, message, details } }) and is what the UI uses to pick a message.
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

type RequestOptions<S extends z.ZodType | undefined> = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  // Schema the response body is validated against. Without it, the body is ignored (e.g. 204).
  schema?: S;
};

type Result<S> = S extends z.ZodType ? z.output<S> : undefined;

/**
 * fetch wrapper for our API. Relative paths keep requests on the same origin (Vite proxy in
 * development, Vercel rewrite in production), so the session cookie is sent automatically.
 * Responses are validated with the shared Zod schemas: if the API and the front end drift apart,
 * it fails here with a clear error instead of somewhere deep in a component.
 */
export async function apiFetch<S extends z.ZodType | undefined = undefined>(
  path: string,
  { method = "GET", body, schema }: RequestOptions<S> = {},
): Promise<Result<S>> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) throw await toApiRequestError(response);

  if (!schema) return undefined as Result<S>;
  return schema.parse(await response.json()) as Result<S>;
}

async function toApiRequestError(response: Response): Promise<ApiRequestError> {
  const parsed = apiErrorSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) {
    return new ApiRequestError(response.status, "UNKNOWN_ERROR", response.statusText);
  }
  const { code, message, details } = parsed.data.error;
  return new ApiRequestError(response.status, code, message, details);
}

import { z } from "zod";
import { HttpError } from "../middleware/errors.js";

// Validates request data (body, params or query) and returns it typed.
// A helper instead of a middleware: in Express 5 `req.query` is read-only, and a middleware
// can't pass the inferred type on to the handler. Here the handler gets the exact type.
export function parseOrThrow<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(
      400,
      "VALIDATION_ERROR",
      "Invalid request data",
      z.flattenError(result.error),
    );
  }
  return result.data;
}

export const idParamsSchema = z.object({ id: z.uuid() });

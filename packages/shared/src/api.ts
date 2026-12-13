import { z } from "zod";

// Shape of every error returned by our API (not by Better Auth, which uses its own format).
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export type ApiError = z.infer<typeof apiErrorSchema>;

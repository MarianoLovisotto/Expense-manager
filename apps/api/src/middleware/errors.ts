import type { ErrorRequestHandler, RequestHandler } from "express";

// Error with an HTTP status and an app-specific code. Every API error is sent as
// { error: { code, message, details? } }.
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: `Route not found: ${req.method} ${req.originalUrl}` },
  });
};

// Express 5 also forwards errors from async handlers (rejected promises) here.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    const { status, code, message, details } = err;
    res
      .status(status)
      .json({ error: { code, message, ...(details !== undefined && { details }) } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Internal server error" } });
};

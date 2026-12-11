import type { ErrorRequestHandler, RequestHandler } from "express";

// Error con status HTTP y código propio. Todos los errores de la API salen con el formato
// { error: { code, message } }.
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const notFound: RequestHandler = (req, res) => {
  res
    .status(404)
    .json({ error: { code: "NOT_FOUND", message: `No existe ${req.method} ${req.originalUrl}` } });
};

// Express 5 manda acá también los errores de handlers async (promesas rechazadas).
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  console.error(err);
  res
    .status(500)
    .json({ error: { code: "INTERNAL_ERROR", message: "Error interno del servidor" } });
};

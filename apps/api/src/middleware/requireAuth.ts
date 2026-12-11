import { fromNodeHeaders } from "better-auth/node";
import type { Request, RequestHandler } from "express";
import { auth } from "../auth";
import { HttpError } from "./errors";

// Valida la sesión contra la base (la cookie solo lleva un token opaco) y deja el usuario
// en req.user. Sin sesión válida responde 401.
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const result = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  // Hay que chequear result?.user, no solo result.
  if (!result?.user) throw new HttpError(401, "UNAUTHORIZED", "Tenés que iniciar sesión");
  req.user = result.user;
  req.session = result.session;
  next();
};

// Para usar dentro de handlers protegidos con requireAuth: devuelve el usuario ya tipado
// como presente, sin necesidad de `req.user!`.
export function getSessionUser(req: Request) {
  if (!req.user) throw new HttpError(401, "UNAUTHORIZED", "Tenés que iniciar sesión");
  return req.user;
}

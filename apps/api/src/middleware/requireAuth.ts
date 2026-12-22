import { fromNodeHeaders } from "better-auth/node";
import type { Request, RequestHandler } from "express";
import { auth } from "../auth/index.js";
import { HttpError } from "./errors.js";
import { timed } from "./serverTiming.js";

// Validates the session against the database (the cookie only holds an opaque token) and
// sets req.user. Responds 401 without a valid session.
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const result = await timed("auth", () =>
    auth.api.getSession({ headers: fromNodeHeaders(req.headers) }),
  );
  // Check result?.user, not just result.
  if (!result?.user) throw new HttpError(401, "UNAUTHORIZED", "Authentication required");
  req.user = result.user;
  req.session = result.session;
  next();
};

// For use inside handlers protected by requireAuth: returns the user typed as present,
// without needing `req.user!`.
export function getSessionUser(req: Request) {
  if (!req.user) throw new HttpError(401, "UNAUTHORIZED", "Authentication required");
  return req.user;
}

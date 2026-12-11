import type { AuthSession } from "../auth";

declare global {
  namespace Express {
    interface Request {
      // Set by the requireAuth middleware.
      user?: AuthSession["user"];
      session?: AuthSession["session"];
    }
  }
}

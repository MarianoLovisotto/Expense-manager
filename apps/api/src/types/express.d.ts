import type { AuthSession } from "../auth";

declare global {
  namespace Express {
    interface Request {
      // Los completa el middleware requireAuth.
      user?: AuthSession["user"];
      session?: AuthSession["session"];
    }
  }
}

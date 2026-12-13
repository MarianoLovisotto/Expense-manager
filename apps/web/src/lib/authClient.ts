import { createAuthClient } from "better-auth/react";

// No baseURL: uses the current origin + /api/auth. In development it goes through the Vite proxy
// and in production through the Vercel rewrite, so front end and API share an origin and the
// session cookie works without configuring CORS.
export const authClient = createAuthClient();

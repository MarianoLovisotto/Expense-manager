import { anonymousClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// No baseURL: uses the current origin + /api/auth. In development it goes through the Vite proxy
// and in production through the Vercel rewrite, so front end and API share an origin and the
// session cookie works without configuring CORS.
// anonymousClient adds signIn.anonymous and deleteAnonymousUser (demo accounts) and types
// session.user.isAnonymous.
export const authClient = createAuthClient({ plugins: [anonymousClient()] });

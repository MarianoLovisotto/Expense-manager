import { createAuthClient } from "better-auth/react";

// Sin baseURL: usa el origen actual + /api/auth. En desarrollo pasa por el proxy de Vite y en
// producción por el rewrite de Vercel, así que front y API comparten origen y la cookie de
// sesión funciona sin configurar CORS.
export const authClient = createAuthClient();

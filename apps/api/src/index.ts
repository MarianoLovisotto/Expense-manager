// Vercel detects the Express entrypoint by searching this file's text for an import from
// "express", so the type import below is also what marks it as the entrypoint.
import type { Express } from "express";
import { createApp } from "./createApp.js";
import { env } from "./env.js";

const app: Express = createApp();

// On Vercel the platform serves the default export as a function (VERCEL is set there).
// Locally, the same app listens on a port.
if (!process.env.VERCEL) {
  app.listen(env.PORT, () => {
    console.log(`API listening on http://localhost:${env.PORT}`);
  });
}

export default app;

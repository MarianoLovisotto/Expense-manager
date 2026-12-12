import { createApp } from "./createApp.js";
import { env } from "./env.js";

const app = createApp();

// On Vercel the platform serves the default export as a function (VERCEL is set there).
// Locally, the same app listens on a port.
if (!process.env.VERCEL) {
  app.listen(env.PORT, () => {
    console.log(`API listening on http://localhost:${env.PORT}`);
  });
}

export default app;

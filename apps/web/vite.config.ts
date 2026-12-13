import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defaultClientConditions, defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // "source" makes @expense-manager/shared resolve to its TypeScript source, so the front end
    // never depends on shared's compiled dist/ (only Node in the API uses that).
    conditions: ["source", ...defaultClientConditions],
  },
  server: {
    // In development, /api/* goes to the local API. In production the Vercel rewrite handles it,
    // so front end and back end share an origin in both environments and the session cookie works the same.
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});

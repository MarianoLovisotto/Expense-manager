import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In development, /api/* goes to the local API. In production the Vercel rewrite handles it,
    // so front end and back end share an origin in both environments and the session cookie works the same.
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});

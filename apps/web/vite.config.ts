import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // En desarrollo, /api/* va a la API local. En producción lo resuelve el rewrite de Vercel,
    // así front y back comparten origen en los dos entornos y la cookie de sesión funciona igual.
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});

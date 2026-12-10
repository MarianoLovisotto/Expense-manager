import type { HealthResponse } from "@expense-manager/shared";
import express from "express";

// La app se arma acá, separada de index.ts (que solo escucha en un puerto),
// para poder reutilizarla en los tests y en la función serverless de Vercel.
export function createApp() {
  const app = express();

  // El handler de Better Auth (/api/auth/*) se va a montar acá, ANTES de express.json().
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    const body: HealthResponse = { status: "ok" };
    res.json(body);
  });

  return app;
}

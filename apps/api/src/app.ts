import type { HealthResponse } from "@expense-manager/shared";
import { toNodeHandler } from "better-auth/node";
import express from "express";
import { auth } from "./auth";
import { errorHandler, notFound } from "./middleware/errors";
import { categoriesRouter } from "./routes/categories";

// La app se arma acá, separada de index.ts (que solo escucha en un puerto),
// para poder reutilizarla en los tests y en la función serverless de Vercel.
export function createApp() {
  const app = express();

  // Better Auth va ANTES de express.json(): necesita leer el body crudo del request.
  // "{*any}" es la sintaxis de Express 5 para "cualquier ruta debajo de /api/auth".
  app.all("/api/auth/{*any}", toNodeHandler(auth));

  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    const body: HealthResponse = { status: "ok" };
    res.json(body);
  });

  app.use("/api/categories", categoriesRouter);

  app.use("/api", notFound);
  app.use(errorHandler);

  return app;
}

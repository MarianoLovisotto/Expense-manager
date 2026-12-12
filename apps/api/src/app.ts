import type { HealthResponse } from "@expense-manager/shared";
import { toNodeHandler } from "better-auth/node";
import express from "express";
import { auth } from "./auth";
import { errorHandler, notFound } from "./middleware/errors";
import { categoriesRouter } from "./routes/categories";
import { categoryRulesRouter } from "./routes/categoryRules";
import { expensesRouter } from "./routes/expenses";
import { statsRouter } from "./routes/stats";

// The app is built here, separate from index.ts (which only listens on a port),
// so it can be reused in tests and in the Vercel serverless function.
export function createApp() {
  const app = express();

  // Better Auth goes BEFORE express.json(): it needs to read the raw request body.
  // "{*any}" is Express 5 syntax for "any path under /api/auth".
  app.all("/api/auth/{*any}", toNodeHandler(auth));

  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    const body: HealthResponse = { status: "ok" };
    res.json(body);
  });

  app.use("/api/categories", categoriesRouter);
  app.use("/api/category-rules", categoryRulesRouter);
  app.use("/api/expenses", expensesRouter);
  app.use("/api/stats", statsRouter);

  app.use("/api", notFound);
  app.use(errorHandler);

  return app;
}

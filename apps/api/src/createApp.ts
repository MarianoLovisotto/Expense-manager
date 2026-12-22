import type { HealthResponse } from "@expense-manager/shared";
import { toNodeHandler } from "better-auth/node";
import express from "express";
import { auth } from "./auth/index.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { serverTiming } from "./middleware/serverTiming.js";
import { categoriesRouter } from "./routes/categories.js";
import { categoryRulesRouter } from "./routes/categoryRules.js";
import { demoRouter } from "./routes/demo.js";
import { expensesRouter } from "./routes/expenses.js";
import { recurringRouter } from "./routes/recurring.js";
import { statsRouter } from "./routes/stats.js";

// The app is built here, separate from index.ts (the entrypoint), so tests can create it without
// listening on a port. This file must not be named app.ts: Vercel looks for the Express entrypoint
// in src/app before src/index, and this module has no default export.
export function createApp() {
  const app = express();
  // Don't advertise the framework in every response (X-Powered-By: Express).
  app.disable("x-powered-by");

  // First, so the total covers every other middleware, Better Auth included.
  app.use(serverTiming);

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
  app.use("/api/demo", demoRouter);
  app.use("/api/expenses", expensesRouter);
  app.use("/api/recurring-rules", recurringRouter);
  app.use("/api/stats", statsRouter);

  app.use("/api", notFound);
  app.use(errorHandler);

  return app;
}

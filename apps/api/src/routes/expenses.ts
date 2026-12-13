import {
  expenseCreateSchema,
  expenseListQuerySchema,
  expenseUpdateSchema,
} from "@expense-manager/shared";
import { Router } from "express";
import { idParamsSchema, parseOrThrow } from "../lib/validate.js";
import { getSessionUser, requireAuth } from "../middleware/requireAuth.js";
import { createExpense, deleteExpense, listExpenses, updateExpense } from "../services/expenses.js";

export const expensesRouter = Router();

expensesRouter.use(requireAuth);

expensesRouter.get("/", async (req, res) => {
  const user = getSessionUser(req);
  const query = parseOrThrow(expenseListQuerySchema, req.query);
  res.json(await listExpenses(user.id, query));
});

expensesRouter.post("/", async (req, res) => {
  const user = getSessionUser(req);
  const input = parseOrThrow(expenseCreateSchema, req.body);
  res.status(201).json(await createExpense(user.id, input));
});

expensesRouter.patch("/:id", async (req, res) => {
  const user = getSessionUser(req);
  const { id } = parseOrThrow(idParamsSchema, req.params);
  const patch = parseOrThrow(expenseUpdateSchema, req.body);
  res.json(await updateExpense(user.id, id, patch));
});

expensesRouter.delete("/:id", async (req, res) => {
  const user = getSessionUser(req);
  const { id } = parseOrThrow(idParamsSchema, req.params);
  await deleteExpense(user.id, id);
  res.status(204).end();
});

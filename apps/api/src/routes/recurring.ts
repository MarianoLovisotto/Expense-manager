import {
  recurringConfirmSchema,
  recurringDismissSchema,
  recurringPendingQuerySchema,
  recurringRuleCreateSchema,
  recurringRuleUpdateSchema,
} from "@expense-manager/shared";
import { Router } from "express";
import { idParamsSchema, parseOrThrow } from "../lib/validate.js";
import { getSessionUser, requireAuth } from "../middleware/requireAuth.js";
import {
  confirmPending,
  createRule,
  deleteRule,
  dismissPending,
  listPending,
  listRules,
  updateRule,
} from "../services/recurring.js";

export const recurringRouter = Router();

recurringRouter.use(requireAuth);

recurringRouter.get("/", async (req, res) => {
  const user = getSessionUser(req);
  res.json(await listRules(user.id));
});

recurringRouter.post("/", async (req, res) => {
  const user = getSessionUser(req);
  const input = parseOrThrow(recurringRuleCreateSchema, req.body);
  res.status(201).json(await createRule(user.id, input));
});

recurringRouter.get("/pending", async (req, res) => {
  const user = getSessionUser(req);
  const { today } = parseOrThrow(recurringPendingQuerySchema, req.query);
  res.json(await listPending(user.id, today));
});

recurringRouter.patch("/:id", async (req, res) => {
  const user = getSessionUser(req);
  const { id } = parseOrThrow(idParamsSchema, req.params);
  const patch = parseOrThrow(recurringRuleUpdateSchema, req.body);
  res.json(await updateRule(user.id, id, patch));
});

recurringRouter.delete("/:id", async (req, res) => {
  const user = getSessionUser(req);
  const { id } = parseOrThrow(idParamsSchema, req.params);
  await deleteRule(user.id, id);
  res.status(204).end();
});

recurringRouter.post("/:id/confirm", async (req, res) => {
  const user = getSessionUser(req);
  const { id } = parseOrThrow(idParamsSchema, req.params);
  const input = parseOrThrow(recurringConfirmSchema, req.body);
  res.status(201).json(await confirmPending(user.id, id, input));
});

recurringRouter.post("/:id/dismiss", async (req, res) => {
  const user = getSessionUser(req);
  const { id } = parseOrThrow(idParamsSchema, req.params);
  const input = parseOrThrow(recurringDismissSchema, req.body);
  await dismissPending(user.id, id, input);
  res.status(204).end();
});

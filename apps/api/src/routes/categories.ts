import { categoryInputSchema, deleteCategoryQuerySchema } from "@expense-manager/shared";
import { Router } from "express";
import { idParamsSchema, parseOrThrow } from "../lib/validate.js";
import { getSessionUser, requireAuth } from "../middleware/requireAuth.js";
import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
} from "../services/categories.js";

export const categoriesRouter = Router();

categoriesRouter.use(requireAuth);

categoriesRouter.get("/", async (req, res) => {
  const user = getSessionUser(req);
  res.json(await listCategories(user.id));
});

categoriesRouter.post("/", async (req, res) => {
  const user = getSessionUser(req);
  const { name } = parseOrThrow(categoryInputSchema, req.body);
  res.status(201).json(await createCategory(user.id, name));
});

categoriesRouter.patch("/:id", async (req, res) => {
  const user = getSessionUser(req);
  const { id } = parseOrThrow(idParamsSchema, req.params);
  const { name } = parseOrThrow(categoryInputSchema, req.body);
  res.json(await renameCategory(user.id, id, name));
});

categoriesRouter.delete("/:id", async (req, res) => {
  const user = getSessionUser(req);
  const { id } = parseOrThrow(idParamsSchema, req.params);
  const { moveTo } = parseOrThrow(deleteCategoryQuerySchema, req.query);
  await deleteCategory(user.id, id, moveTo);
  res.status(204).end();
});

import { Router } from "express";
import { getSessionUser, requireAuth } from "../middleware/requireAuth";
import { listCategories } from "../services/categories";

export const categoriesRouter = Router();

categoriesRouter.use(requireAuth);

categoriesRouter.get("/", async (req, res) => {
  const user = getSessionUser(req);
  res.json(await listCategories(user.id));
});

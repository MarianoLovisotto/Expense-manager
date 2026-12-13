import { Router } from "express";
import { getSessionUser, requireAuth } from "../middleware/requireAuth.js";
import { listCategoryRules } from "../services/categoryRules.js";

export const categoryRulesRouter = Router();

categoryRulesRouter.use(requireAuth);

// The front end loads all rules at once (there are few) and looks them up in the browser while
// the user types, instead of sending one request per keystroke.
categoryRulesRouter.get("/", async (req, res) => {
  const user = getSessionUser(req);
  res.json(await listCategoryRules(user.id));
});

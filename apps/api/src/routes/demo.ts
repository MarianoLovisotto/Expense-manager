import { demoSeedSchema } from "@expense-manager/shared";
import { Router } from "express";
import { parseOrThrow } from "../lib/validate.js";
import { getSessionUser, requireAuth } from "../middleware/requireAuth.js";
import { seedDemo } from "../services/demo.js";

export const demoRouter = Router();

demoRouter.use(requireAuth);

// Second step of "Probar la demo", after POST /api/auth/sign-in/anonymous: Better Auth creates the
// account and its session, and this fills it. Account creation stays in Better Auth (origin
// check, rate limit, cookie), and the sample data stays in our API, which knows the domain.
demoRouter.post("/seed", async (req, res) => {
  const user = getSessionUser(req);
  const { today } = parseOrThrow(demoSeedSchema, req.body);
  await seedDemo(user.id, today);
  res.status(204).end();
});

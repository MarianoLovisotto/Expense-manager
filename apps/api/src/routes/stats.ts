import {
  compareStatsQuerySchema,
  monthlyStatsQuerySchema,
  weeklyStatsQuerySchema,
  yearlyStatsQuerySchema,
} from "@expense-manager/shared";
import { Router } from "express";
import { parseOrThrow } from "../lib/validate.js";
import { getSessionUser, requireAuth } from "../middleware/requireAuth.js";
import {
  getCompareStats,
  getMonthlyStats,
  getWeeklyStats,
  getYearlyStats,
} from "../services/stats.js";

export const statsRouter = Router();

statsRouter.use(requireAuth);

statsRouter.get("/monthly", async (req, res) => {
  const user = getSessionUser(req);
  res.json(await getMonthlyStats(user.id, parseOrThrow(monthlyStatsQuerySchema, req.query)));
});

statsRouter.get("/weekly", async (req, res) => {
  const user = getSessionUser(req);
  res.json(await getWeeklyStats(user.id, parseOrThrow(weeklyStatsQuerySchema, req.query)));
});

statsRouter.get("/yearly", async (req, res) => {
  const user = getSessionUser(req);
  res.json(await getYearlyStats(user.id, parseOrThrow(yearlyStatsQuerySchema, req.query)));
});

statsRouter.get("/compare", async (req, res) => {
  const user = getSessionUser(req);
  res.json(await getCompareStats(user.id, parseOrThrow(compareStatsQuerySchema, req.query)));
});

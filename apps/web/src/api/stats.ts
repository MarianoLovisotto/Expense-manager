import {
  compareStatsSchema,
  monthlyStatsSchema,
  weeklyStatsSchema,
  yearlyStatsSchema,
  type IsoDate,
  type YearMonth,
} from "@expense-manager/shared";
import { apiFetch } from "../lib/apiClient";

const query = (params: Record<string, string>) => new URLSearchParams(params).toString();

export function fetchMonthlyStats(month: YearMonth, today: IsoDate) {
  return apiFetch(`/stats/monthly?${query({ month, today })}`, { schema: monthlyStatsSchema });
}

export function fetchWeeklyStats(month: YearMonth) {
  return apiFetch(`/stats/weekly?${query({ month })}`, { schema: weeklyStatsSchema });
}

export function fetchYearlyStats(year: string, today: IsoDate) {
  return apiFetch(`/stats/yearly?${query({ year, today })}`, { schema: yearlyStatsSchema });
}

export function fetchCompareStats(a: YearMonth, b: YearMonth) {
  return apiFetch(`/stats/compare?${query({ a, b })}`, { schema: compareStatsSchema });
}

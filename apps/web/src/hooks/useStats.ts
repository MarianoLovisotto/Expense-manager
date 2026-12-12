import { todayLocal, type YearMonth } from "@expense-manager/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  fetchCompareStats,
  fetchMonthlyStats,
  fetchWeeklyStats,
  fetchYearlyStats,
} from "../api/stats";

// Every stats query hangs from ["stats"], so a change to expenses or categories can invalidate
// all of them at once.
export const statsKeys = {
  all: ["stats"] as const,
  monthly: (month: YearMonth, today: string) => ["stats", "monthly", month, today] as const,
  weekly: (month: YearMonth) => ["stats", "weekly", month] as const,
  yearly: (year: string, today: string) => ["stats", "yearly", year, today] as const,
  compare: (a: YearMonth, b: YearMonth) => ["stats", "compare", a, b] as const,
};

// keepPreviousData: when changing month or year, the previous charts stay on screen until the
// new data arrives, instead of flashing a loading state.

export function useMonthlyStats(month: YearMonth) {
  // "today" is part of the key: the current month's average changes from one day to the next.
  const today = todayLocal();
  return useQuery({
    queryKey: statsKeys.monthly(month, today),
    queryFn: () => fetchMonthlyStats(month, today),
    placeholderData: keepPreviousData,
  });
}

export function useWeeklyStats(month: YearMonth) {
  return useQuery({
    queryKey: statsKeys.weekly(month),
    queryFn: () => fetchWeeklyStats(month),
    placeholderData: keepPreviousData,
  });
}

export function useYearlyStats(year: string) {
  const today = todayLocal();
  return useQuery({
    queryKey: statsKeys.yearly(year, today),
    queryFn: () => fetchYearlyStats(year, today),
    placeholderData: keepPreviousData,
  });
}

export function useCompareStats(a: YearMonth, b: YearMonth) {
  return useQuery({
    queryKey: statsKeys.compare(a, b),
    queryFn: () => fetchCompareStats(a, b),
    placeholderData: keepPreviousData,
  });
}

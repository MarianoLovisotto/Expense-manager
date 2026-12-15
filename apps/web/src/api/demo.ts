import type { IsoDate } from "@expense-manager/shared";
import { apiFetch } from "../lib/apiClient";

/** Fills the signed-in demo account with sample data dated around the visitor's today. */
export function seedDemo(today: IsoDate) {
  return apiFetch("/demo/seed", { method: "POST", body: { today } });
}

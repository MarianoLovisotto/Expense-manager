import { describe, expect, it } from "vitest";
import { anonymous, createTestUser } from "../test/helpers.js";

// "total;dur=1.2, auth;dur=3.4;desc="1x"" → { total: { dur: 1.2 }, auth: { dur: 3.4, count: 1 } }
function parseServerTiming(header: string | undefined) {
  const metrics: Record<string, { dur: number; count?: number }> = {};
  for (const entry of (header ?? "").split(", ")) {
    const [name, ...params] = entry.split(";");
    const dur = Number(params.find((p) => p.startsWith("dur="))?.slice(4));
    const desc = params.find((p) => p.startsWith("desc="))?.match(/"(\d+)x"/)?.[1];
    if (name) metrics[name] = { dur, ...(desc && { count: Number(desc) }) };
  }
  return metrics;
}

describe("Server-Timing header", () => {
  it("reports only the total when the request doesn't touch the database", async () => {
    const res = await anonymous().get("/api/health");

    const metrics = parseServerTiming(res.headers["server-timing"]);
    expect(Object.keys(metrics)).toEqual(["total"]);
    expect(metrics.total?.dur).toBeGreaterThanOrEqual(0);
  });

  it("splits the session check and the queries of an authenticated request", async () => {
    const me = await createTestUser();

    const res = await me.get("/stats/monthly?month=2026-03&today=2026-03-15");

    expect(res.status).toBe(200);
    const metrics = parseServerTiming(res.headers["server-timing"]);
    expect(metrics.auth?.count).toBe(1);
    // Better Auth reads the session through the pg pool. The connection was opened by an
    // earlier request (the sign-up), so this also checks the time lands on this request.
    expect(metrics.pool?.count).toBeGreaterThanOrEqual(1);
    // The stats endpoint is a single db.batch: one HTTP request to Neon.
    expect(metrics.db?.count).toBe(1);
    expect(metrics.total?.dur).toBeGreaterThanOrEqual(metrics.db?.dur ?? Infinity);
  });

  it("also reports errors, which go through the same response path", async () => {
    const res = await anonymous().get("/api/expenses?date=2026-03-01");

    expect(res.status).toBe(401);
    expect(parseServerTiming(res.headers["server-timing"]).auth?.count).toBe(1);
  });
});

import { defaultClientConditions, defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

// Date code is tested in three time zones: a negative offset (where the users are), UTC (where
// servers and CI run, and where timezone bugs stay hidden) and the largest positive offset.
// See docs/plan-v2.md, section 10 ("Fechas").
const TIME_ZONES = ["America/Argentina/Buenos_Aires", "UTC", "Pacific/Kiritimati"];

// "source" makes @expense-manager/shared resolve to its TypeScript source instead of the compiled
// dist/, so tests never run against a stale build. Client conditions apply to jsdom, server
// conditions to Node.
const sourceFirst = {
  resolve: { conditions: ["source", ...defaultClientConditions] },
  ssr: { resolve: { conditions: ["source", ...defaultServerConditions] } },
};

export default defineConfig({
  test: {
    projects: [
      ...TIME_ZONES.map((timeZone) => ({
        ...sourceFirst,
        test: {
          name: `shared (${timeZone})`,
          include: ["packages/shared/src/**/*.test.ts"],
          // Set here and not with `TZ=... vitest`: some shells (Git Bash on Windows) drop
          // a TZ variable that contains a slash.
          env: { TZ: timeZone },
        },
      })),
      {
        ...sourceFirst,
        test: {
          name: "web",
          include: ["apps/web/src/**/*.test.{ts,tsx}"],
          environment: "jsdom",
          setupFiles: ["apps/web/src/test/setup.ts"],
          env: { TZ: "America/Argentina/Buenos_Aires" },
        },
      },
      {
        ...sourceFirst,
        test: {
          name: "api",
          include: ["apps/api/src/**/*.test.ts"],
          environment: "node",
          // Runs against the Neon `test` branch: real drivers, db.batch and Postgres 18.
          setupFiles: ["apps/api/src/test/env.ts"],
          globalSetup: ["apps/api/src/test/globalSetup.ts"],
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});

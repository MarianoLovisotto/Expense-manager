import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "../db/index.js";
import { expenses, user } from "../db/schema/index.js";
import { hasDemoCapacity } from "../services/demo.js";
import { buildDemoExpenses } from "../services/demoData.js";
import { anonymous, createDemoUser, createTestUser } from "../test/helpers.js";

const TODAY = "2026-12-14";

describe("POST /api/auth/sign-in/anonymous", () => {
  it("creates a demo account flagged as anonymous, with an email nobody owns", async () => {
    const demo = await createDemoUser();
    const [row] = await db.select().from(user).where(eq(user.id, demo.id));
    expect(row?.isAnonymous).toBe(true);
    expect(row?.name).toBe("Demo");
    expect(row?.email).toMatch(/@demo\.invalid$/);
  });

  it("deletes expired demos before creating a new one", async () => {
    const old = await createDemoUser();
    const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    await db.update(user).set({ createdAt: twoDaysAgo }).where(eq(user.id, old.id));

    await createDemoUser();

    expect(await db.$count(user, eq(user.id, old.id))).toBe(0);
    // Its session went with it (cascade): the visitor gets a 401, not someone else's data.
    expect((await old.get("/categories")).status).toBe(401);
  });

  it("keeps demos younger than the lifetime", async () => {
    const recent = await createDemoUser();
    await createDemoUser();
    expect(await db.$count(user, eq(user.id, recent.id))).toBe(1);
  });
});

describe("POST /api/auth/delete-anonymous-user (Salir de la demo)", () => {
  it("deletes the demo account with its data right away", async () => {
    const demo = await createDemoUser();
    await demo.post("/demo/seed", { today: TODAY });

    expect((await demo.post("/auth/delete-anonymous-user")).status).toBe(200);
    expect(await db.$count(user, eq(user.id, demo.id))).toBe(0);
    expect(await db.$count(expenses, eq(expenses.userId, demo.id))).toBe(0);
  });

  it("can't delete a regular account", async () => {
    const me = await createTestUser();
    expect((await me.post("/auth/delete-anonymous-user")).status).toBe(403);
    expect(await db.$count(user, eq(user.id, me.id))).toBe(1);
  });
});

describe("hasDemoCapacity", () => {
  it("compares the active demos with the cap", async () => {
    await createDemoUser();
    expect(await hasDemoCapacity(0)).toBe(false);
    expect(await hasDemoCapacity(Number.MAX_SAFE_INTEGER)).toBe(true);
  });
});

describe("POST /api/demo/seed", () => {
  it("fills a demo account with sample data around the client's today", async () => {
    const demo = await createDemoUser();
    expect((await demo.post("/demo/seed", { today: TODAY })).status).toBe(204);

    const categories = (await demo.get("/categories")).body as { name: string }[];
    // Defaults first, then the extras: same order (and colors) as a regular account.
    expect(categories.map((c) => c.name)).toEqual([
      "Comida",
      "Transporte",
      "Servicios",
      "Entretenimiento",
      "Otros",
      "Supermercado",
      "Salud",
      "Hogar",
    ]);

    const sample = buildDemoExpenses(TODAY);
    const november = sample.filter((e) => e.date.startsWith("2026-11"));
    const res = await demo.get("/expenses?month=2026-11");
    expect(res.body).toHaveLength(november.length);
    const december = (await demo.get("/expenses?month=2026-12")).body as { date: string }[];
    expect(december.every((e) => e.date <= TODAY)).toBe(true);

    // One rule per description, so the form preselects the category while the visitor types.
    const rules = (await demo.get("/category-rules")).body as { normalizedName: string }[];
    expect(rules.map((r) => r.normalizedName)).toContain("supermercado coto");
  });

  it("is idempotent: a retried request doesn't duplicate the data", async () => {
    const demo = await createDemoUser();
    await demo.post("/demo/seed", { today: TODAY });
    await demo.post("/demo/seed", { today: TODAY });
    const res = await demo.get("/expenses?month=2026-11");
    expect(res.body).toHaveLength(
      buildDemoExpenses(TODAY).filter((e) => e.date.startsWith("2026-11")).length,
    );
  });

  it("refuses regular accounts", async () => {
    const me = await createTestUser();
    const res = await me.post("/demo/seed", { today: TODAY });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("NOT_A_DEMO_ACCOUNT");
    expect((await me.get("/expenses?month=2026-11")).body).toHaveLength(0);
  });

  it("validates today", async () => {
    const demo = await createDemoUser();
    const res = await demo.post("/demo/seed", { today: "2026-02-30" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("requires a session", async () => {
    const res = await anonymous().post("/api/demo/seed").send({ today: TODAY });
    expect(res.status).toBe(401);
  });
});

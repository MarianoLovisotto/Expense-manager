import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/index.js";
import { categories } from "../db/schema/index.js";
import { anonymous, categoriesOf, createTestUser, type TestUser } from "../test/helpers.js";

let me: TestUser;
let ids: Awaited<ReturnType<typeof categoriesOf>>;
beforeEach(async () => {
  me = await createTestUser();
  ids = await categoriesOf(me);
});

const base = { description: "Gasto", amount: "100", date: "2026-03-10" };
const rulesOf = async (client: TestUser) => (await client.get("/category-rules")).body;

describe("POST /api/expenses: auto-categorization", () => {
  it("uses the fallback when there's no category and no rule, and saves no rule", async () => {
    const res = await me.post("/expenses", { ...base, description: "Café" });
    expect(res.status).toBe(201);
    expect(res.body.categoryId).toBe(ids.fallback);
    expect(await rulesOf(me)).toEqual([]);
  });

  it("saves the chosen category as a normalized rule and applies it next time", async () => {
    const comida = ids.byName("Comida");
    const res = await me.post("/expenses", {
      ...base,
      description: "  Uber   EATS ",
      categoryId: comida,
    });
    expect(res.body.description).toBe("Uber   EATS"); // stored as typed, trimmed
    expect(await rulesOf(me)).toEqual([{ normalizedName: "uber eats", categoryId: comida }]);

    const next = await me.post("/expenses", { ...base, description: "uber eats" });
    expect(next.body.categoryId).toBe(comida);
  });

  it("lets the last explicit choice win", async () => {
    await me.post("/expenses", { ...base, description: "Uber", categoryId: ids.byName("Comida") });
    await me.post("/expenses", {
      ...base,
      description: "UBER",
      categoryId: ids.byName("Transporte"),
    });
    const auto = await me.post("/expenses", { ...base, description: "uber" });
    expect(auto.body.categoryId).toBe(ids.byName("Transporte"));
    expect(await rulesOf(me)).toHaveLength(1);
  });

  it("repairs a user with no fallback: creates the defaults and saves the expense", async () => {
    await db.delete(categories).where(eq(categories.userId, me.id));
    const res = await me.post("/expenses", base);
    expect(res.status).toBe(201);
    expect(res.body.categoryId).toBe((await categoriesOf(me)).fallback);
  });
});

describe("POST /api/expenses: values", () => {
  it("returns the amount as an exact string and the date as YYYY-MM-DD", async () => {
    const res = await me.post("/expenses", { ...base, amount: "1500.5", date: "2026-03-01" });
    expect(res.body).toMatchObject({ amount: "1500.50", date: "2026-03-01" });
  });

  it.each([
    ["amount 0", { amount: "0" }],
    ["amount with a comma", { amount: "1,5" }],
    ["amount with 3 decimals", { amount: "1.555" }],
    ["amount as a number", { amount: 10 }],
    ["amount too big", { amount: "12345678901" }],
    ["a date that doesn't exist", { date: "2026-02-30" }],
    ["a date in another format", { date: "10/03/2026" }],
    ["a blank description", { description: "   " }],
    ["a malformed categoryId", { categoryId: "nope" }],
  ])("rejects %s", async (_, override) => {
    const res = await me.post("/expenses", { ...base, ...override });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it.each([
    ["another user's category", async () => (await categoriesOf(await createTestUser())).fallback],
    ["a category that doesn't exist", async () => randomUUID()],
  ])("rejects %s atomically (no expense, no rule)", async (_, pickCategory) => {
    const res = await me.post("/expenses", {
      ...base,
      description: "Robo",
      categoryId: await pickCategory(),
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_CATEGORY");
    expect((await me.get("/expenses?month=2026-03")).body).toEqual([]);
    expect(await rulesOf(me)).toEqual([]);
  });
});

describe("GET /api/expenses", () => {
  it("filters a month by its exact boundaries (the v1 timezone bug)", async () => {
    for (const date of ["2026-02-28", "2026-03-01", "2026-03-31", "2026-04-01"]) {
      await me.post("/expenses", { ...base, date });
    }
    const res = await me.get("/expenses?month=2026-03");
    expect(res.body.map((e: { date: string }) => e.date)).toEqual(["2026-03-01", "2026-03-31"]);
  });

  it("filters by day", async () => {
    await me.post("/expenses", { ...base, date: "2026-03-01" });
    await me.post("/expenses", { ...base, date: "2026-03-02" });
    const res = await me.get("/expenses?date=2026-03-01");
    expect(res.body).toHaveLength(1);
  });

  it.each(["", "?date=2026-03-01&month=2026-03", "?month=2026-13"])(
    "rejects the query %j",
    async (query) => {
      expect((await me.get(`/expenses${query}`)).status).toBe(400);
    },
  );

  it("never shows another user's expenses", async () => {
    await me.post("/expenses", base);
    const other = await createTestUser();
    expect((await other.get("/expenses?month=2026-03")).body).toEqual([]);
    expect(await rulesOf(other)).toEqual([]);
  });

  it("requires a session", async () => {
    expect((await anonymous().get("/api/expenses?month=2026-03")).status).toBe(401);
    expect((await anonymous().get("/api/category-rules")).status).toBe(401);
  });
});

describe("PATCH /api/expenses/:id", () => {
  async function createUber() {
    const res = await me.post("/expenses", {
      ...base,
      description: "Uber",
      categoryId: ids.byName("Comida"),
    });
    return res.body.id as string;
  }

  it("updates the amount without touching the rule", async () => {
    const id = await createUber();
    await me.post("/expenses", {
      ...base,
      description: "uber",
      categoryId: ids.byName("Transporte"),
    });

    const res = await me.patch(`/expenses/${id}`, { amount: "999.99" });
    expect(res.body).toMatchObject({ amount: "999.99", categoryId: ids.byName("Comida") });
    expect((await rulesOf(me))[0].categoryId).toBe(ids.byName("Transporte"));
  });

  it("updates the rule from the stored description when the category changes", async () => {
    const id = await createUber();
    const res = await me.patch(`/expenses/${id}`, { categoryId: ids.byName("Servicios") });
    expect(res.body.categoryId).toBe(ids.byName("Servicios"));
    expect(await rulesOf(me)).toEqual([
      { normalizedName: "uber", categoryId: ids.byName("Servicios") },
    ]);
  });

  it("rolls back when the new category is invalid", async () => {
    const id = await createUber();
    const foreign = (await categoriesOf(await createTestUser())).fallback;
    const res = await me.patch(`/expenses/${id}`, { description: "Otro", categoryId: foreign });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_CATEGORY");
    const [expense] = (await me.get("/expenses?month=2026-03")).body;
    expect(expense).toMatchObject({ description: "Uber", categoryId: ids.byName("Comida") });
  });

  it("validates the patch and the id", async () => {
    const id = await createUber();
    expect((await me.patch(`/expenses/${id}`, {})).status).toBe(400);
    expect((await me.patch("/expenses/not-a-uuid", { amount: "1" })).status).toBe(400);
    expect((await me.patch(`/expenses/${randomUUID()}`, { amount: "1" })).status).toBe(404);
  });

  it("answers 404 for another user's expense", async () => {
    const id = await createUber();
    const other = await createTestUser();
    const res = await other.patch(`/expenses/${id}`, { amount: "1" });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("EXPENSE_NOT_FOUND");
  });
});

describe("DELETE /api/expenses/:id", () => {
  it("deletes once, then answers 404", async () => {
    const { body } = await me.post("/expenses", base);
    expect((await me.delete(`/expenses/${body.id}`)).status).toBe(204);
    expect((await me.delete(`/expenses/${body.id}`)).status).toBe(404);
  });

  it("can't delete another user's expense", async () => {
    const { body } = await me.post("/expenses", base);
    const other = await createTestUser();
    expect((await other.delete(`/expenses/${body.id}`)).status).toBe(404);
    expect((await me.get("/expenses?month=2026-03")).body).toHaveLength(1);
  });
});

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/index.js";
import { categories } from "../db/schema/index.js";
import { anonymous, categoriesOf, createTestUser, type TestUser } from "../test/helpers.js";

let me: TestUser;
beforeEach(async () => {
  me = await createTestUser();
});

const addExpense = (client: TestUser, categoryId: string, description = "Gasto") =>
  client.post("/expenses", { description, amount: "100", date: "2026-03-10", categoryId });

describe("GET /api/categories", () => {
  it("gives a new user the default categories, with Otros as the fallback", async () => {
    const res = await me.get("/categories");
    expect(res.status).toBe(200);
    expect(res.body.map((c: { name: string }) => c.name)).toEqual([
      "Comida",
      "Transporte",
      "Servicios",
      "Entretenimiento",
      "Otros",
    ]);
    expect(res.body.filter((c: { isFallback: boolean }) => c.isFallback)).toHaveLength(1);
    expect(res.body.at(-1).isFallback).toBe(true);
  });

  it("repairs a user left without categories (failed sign-up hook)", async () => {
    await db.delete(categories).where(eq(categories.userId, me.id));
    const res = await me.get("/categories");
    expect(res.body).toHaveLength(5);
  });

  it("requires a session", async () => {
    expect((await anonymous().get("/api/categories")).status).toBe(401);
  });
});

describe("POST /api/categories", () => {
  it("creates a category with a trimmed name", async () => {
    const res = await me.post("/categories", { name: "  Ropa  " });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: "Ropa", isFallback: false, color: null });
  });

  it("rejects a duplicate name regardless of case", async () => {
    const res = await me.post("/categories", { name: "COMIDA" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CATEGORY_NAME_TAKEN");
  });

  it.each([
    ["empty", ""],
    ["blank", "   "],
    ["too long", "x".repeat(41)],
  ])("rejects a %s name", async (_, name) => {
    const res = await me.post("/categories", { name });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("lets two users have a category with the same name", async () => {
    const other = await createTestUser();
    expect((await me.post("/categories", { name: "Ropa" })).status).toBe(201);
    expect((await other.post("/categories", { name: "Ropa" })).status).toBe(201);
  });
});

describe("PATCH /api/categories/:id", () => {
  it("renames, including the fallback", async () => {
    const { fallback } = await categoriesOf(me);
    const res = await me.patch(`/categories/${fallback}`, { name: "Varios" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: "Varios", isFallback: true });
  });

  it("allows changing only the case (it doesn't clash with itself)", async () => {
    const { byName } = await categoriesOf(me);
    const res = await me.patch(`/categories/${byName("Comida")}`, { name: "COMIDA" });
    expect(res.status).toBe(200);
  });

  it("rejects the name of another category", async () => {
    const { byName } = await categoriesOf(me);
    const res = await me.patch(`/categories/${byName("Comida")}`, { name: "transporte" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CATEGORY_NAME_TAKEN");
  });

  it("answers 404 for another user's category", async () => {
    const other = await createTestUser();
    const { byName } = await categoriesOf(other);
    const res = await me.patch(`/categories/${byName("Comida")}`, { name: "Robada" });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("CATEGORY_NOT_FOUND");
  });
});

describe("DELETE /api/categories/:id", () => {
  it("deletes a category without expenses", async () => {
    const { byName } = await categoriesOf(me);
    expect((await me.delete(`/categories/${byName("Servicios")}`)).status).toBe(204);
    expect((await categoriesOf(me)).list).toHaveLength(4);
  });

  it("protects the fallback", async () => {
    const { fallback } = await categoriesOf(me);
    const res = await me.delete(`/categories/${fallback}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CATEGORY_PROTECTED");
  });

  it("refuses to delete a category with expenses and reports how many", async () => {
    const { byName } = await categoriesOf(me);
    await addExpense(me, byName("Comida"));
    await addExpense(me, byName("Comida"));
    const res = await me.delete(`/categories/${byName("Comida")}`);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: "CATEGORY_HAS_EXPENSES",
      details: { expenseCount: 2 },
    });
    expect((await categoriesOf(me)).list).toHaveLength(5);
  });

  it("moves expenses and rules with moveTo, then deletes", async () => {
    const { byName } = await categoriesOf(me);
    const [comida, transporte] = [byName("Comida"), byName("Transporte")];
    await addExpense(me, comida, "Pan");

    const res = await me.delete(`/categories/${comida}?moveTo=${transporte}`);
    expect(res.status).toBe(204);

    const expenses = (await me.get("/expenses?month=2026-03")).body;
    expect(expenses.map((e: { categoryId: string }) => e.categoryId)).toEqual([transporte]);
    const rules = (await me.get("/category-rules")).body;
    expect(rules).toEqual([{ normalizedName: "pan", categoryId: transporte }]);
  });

  it.each([
    ["the same category", (ids: { comida: string }) => ids.comida],
    ["a category that doesn't exist", () => randomUUID()],
    ["another user's category", (ids: { foreign: string }) => ids.foreign],
  ])("rejects moving to %s, without changing anything", async (_, pickTarget) => {
    const other = await createTestUser();
    const { byName } = await categoriesOf(me);
    const ids = { comida: byName("Comida"), foreign: (await categoriesOf(other)).byName("Comida") };
    await addExpense(me, ids.comida);

    const res = await me.delete(`/categories/${ids.comida}?moveTo=${pickTarget(ids)}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_MOVE_TARGET");
    // The transaction rolled back: the category and its expense are still there.
    const expenses = (await me.get("/expenses?month=2026-03")).body;
    expect(expenses.map((e: { categoryId: string }) => e.categoryId)).toEqual([ids.comida]);
  });

  it("answers 404 for another user's category", async () => {
    const other = await createTestUser();
    const { byName } = await categoriesOf(other);
    expect((await me.delete(`/categories/${byName("Servicios")}`)).status).toBe(404);
  });
});

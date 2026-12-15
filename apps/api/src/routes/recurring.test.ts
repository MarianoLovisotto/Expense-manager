import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../db/index.js";
import { recurringRules } from "../db/schema/index.js";
import { anonymous, categoriesOf, createTestUser, type TestUser } from "../test/helpers.js";

let me: TestUser;
let ids: Awaited<ReturnType<typeof categoriesOf>>;
beforeEach(async () => {
  me = await createTestUser();
  ids = await categoriesOf(me);
});

type Rule = { id: string; startDate: string; hasHistory: boolean; categoryId: string };

async function createRule(client: TestUser, overrides: object = {}) {
  const res = await client.post("/recurring-rules", {
    description: "Alquiler",
    amount: "500000",
    categoryId: ids.byName("Servicios"),
    frequency: "monthly",
    day: 10,
    startDate: "2026-01-01",
    ...overrides,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as Rule;
}

const pending = async (client: TestUser, today: string) => {
  const res = await client.get(`/recurring-rules/pending?today=${today}`);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body as { ruleId: string; date: string; amount: string }[];
};
const pendingDates = async (client: TestUser, today: string) =>
  (await pending(client, today)).map((item) => item.date);

describe("recurring rules: create and list", () => {
  it("creates a rule and lists it, without history", async () => {
    const rule = await createRule(me);
    expect(rule).toMatchObject({
      description: "Alquiler",
      amount: "500000.00",
      frequency: "monthly",
      day: 10,
      startDate: "2026-01-01",
      hasHistory: false,
    });
    expect((await me.get("/recurring-rules")).body).toEqual([rule]);
  });

  it.each([
    ["a weekly day above 7", { frequency: "weekly", day: 8 }],
    ["a monthly day above 31", { day: 32 }],
    ["day 0", { day: 0 }],
    ["an unknown frequency", { frequency: "daily" }],
    ["amount 0", { amount: "0" }],
    ["a start date that doesn't exist", { startDate: "2026-02-30" }],
  ])("rejects %s", async (_, override) => {
    const res = await me.post("/recurring-rules", {
      description: "X",
      amount: "100",
      categoryId: ids.fallback,
      frequency: "monthly",
      day: 10,
      startDate: "2026-01-01",
      ...override,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects another user's category like a missing one", async () => {
    const other = await createTestUser();
    const res = await me.post("/recurring-rules", {
      description: "X",
      amount: "100",
      categoryId: (await categoriesOf(other)).fallback,
      frequency: "monthly",
      day: 10,
      startDate: "2026-01-01",
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_CATEGORY");
  });

  it("requires a session", async () => {
    expect((await anonymous().get("/api/recurring-rules")).status).toBe(401);
  });
});

describe("recurring rules: pending items", () => {
  it("lists every weekly date that arrived, today included, and none after", async () => {
    // 2026-03-01 is a Sunday; day 5 is Friday.
    await createRule(me, { frequency: "weekly", day: 5, startDate: "2026-03-01" });
    expect(await pendingDates(me, "2026-03-20")).toEqual([
      "2026-03-06",
      "2026-03-13",
      "2026-03-20",
    ]);
    expect(await pendingDates(me, "2026-03-19")).toEqual(["2026-03-06", "2026-03-13"]);
  });

  it("moves a monthly day that a month doesn't have to its last day", async () => {
    await createRule(me, { day: 31, startDate: "2026-01-15" });
    expect(await pendingDates(me, "2026-04-30")).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
    ]);
  });

  it("never lists a date before the start", async () => {
    await createRule(me, { startDate: "2026-03-11" });
    expect(await pendingDates(me, "2026-05-01")).toEqual(["2026-04-10"]);
    expect(await pendingDates(me, "2026-03-11")).toEqual([]);
  });

  it("returns the rule's data with the exact amount", async () => {
    const rule = await createRule(me, { amount: "1500.5", startDate: "2026-03-01" });
    expect(await pending(me, "2026-03-10")).toEqual([
      {
        ruleId: rule.id,
        date: "2026-03-10",
        description: "Alquiler",
        amount: "1500.50",
        categoryId: ids.byName("Servicios"),
      },
    ]);
  });

  it("doesn't show other users' items", async () => {
    await createRule(me);
    const other = await createTestUser();
    expect(await pendingDates(other, "2026-03-20")).toEqual([]);
  });
});

describe("recurring rules: confirm and dismiss", () => {
  it("confirms with the estimate or a corrected amount, creating a regular expense", async () => {
    const rule = await createRule(me);
    const res = await me.post(`/recurring-rules/${rule.id}/confirm`, {
      date: "2026-01-10",
      today: "2026-02-15",
      amount: "512000.50",
    });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body).toMatchObject({
      description: "Alquiler",
      amount: "512000.50",
      date: "2026-01-10",
      categoryId: ids.byName("Servicios"),
    });

    await me.post(`/recurring-rules/${rule.id}/confirm`, {
      date: "2026-02-10",
      today: "2026-02-15",
    });
    const february = (await me.get("/expenses?month=2026-02")).body;
    expect(february).toMatchObject([{ amount: "500000.00", date: "2026-02-10" }]);

    expect(await pendingDates(me, "2026-02-15")).toEqual([]);
    // No category rule: the user didn't choose the category.
    expect((await me.get("/category-rules")).body).toEqual([]);
    expect((await me.get("/recurring-rules")).body[0].hasHistory).toBe(true);
  });

  it("rejects a second confirmation of the same date", async () => {
    const rule = await createRule(me);
    const body = { date: "2026-01-10", today: "2026-02-15" };
    expect((await me.post(`/recurring-rules/${rule.id}/confirm`, body)).status).toBe(201);
    const again = await me.post(`/recurring-rules/${rule.id}/confirm`, body);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("RECURRING_ALREADY_RESOLVED");
    expect((await me.get("/expenses?month=2026-01")).body).toHaveLength(1);
  });

  it("creates a single expense when two confirmations arrive at the same time", async () => {
    const rule = await createRule(me);
    const body = { date: "2026-01-10", today: "2026-02-15" };
    const statuses = await Promise.all([
      me.post(`/recurring-rules/${rule.id}/confirm`, body),
      me.post(`/recurring-rules/${rule.id}/confirm`, body),
    ]).then((responses) => responses.map((res) => res.status).sort());
    expect(statuses).toEqual([201, 409]);
    expect((await me.get("/expenses?month=2026-01")).body).toHaveLength(1);
  });

  it.each([
    ["a future date", "2026-03-10"],
    ["a date the rule isn't scheduled on", "2026-01-11"],
    ["a date before the start", "2025-12-10"],
  ])("rejects %s", async (_, date) => {
    const rule = await createRule(me);
    const res = await me.post(`/recurring-rules/${rule.id}/confirm`, { date, today: "2026-02-15" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("RECURRING_DATE_NOT_PENDING");
  });

  it("dismisses an item for good, without creating an expense", async () => {
    const rule = await createRule(me);
    const body = { date: "2026-01-10", today: "2026-02-15" };
    expect((await me.post(`/recurring-rules/${rule.id}/dismiss`, body)).status).toBe(204);
    expect(await pendingDates(me, "2026-02-15")).toEqual(["2026-02-10"]);
    expect((await me.get("/expenses?month=2026-01")).body).toEqual([]);
    expect((await me.post(`/recurring-rules/${rule.id}/confirm`, body)).status).toBe(409);
  });

  it("doesn't bring an item back when its expense is deleted", async () => {
    const rule = await createRule(me);
    const expense = await me.post(`/recurring-rules/${rule.id}/confirm`, {
      date: "2026-01-10",
      today: "2026-01-20",
    });
    expect((await me.delete(`/expenses/${expense.body.id}`)).status).toBe(204);
    expect(await pendingDates(me, "2026-01-20")).toEqual([]);
  });

  it("answers 404 for another user's rule", async () => {
    const rule = await createRule(me);
    const other = await createTestUser();
    const res = await other.post(`/recurring-rules/${rule.id}/confirm`, {
      date: "2026-01-10",
      today: "2026-02-15",
    });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("RECURRING_RULE_NOT_FOUND");
  });
});

describe("recurring rules: edit", () => {
  it("edits amount, description and category in place, affecting pending items only", async () => {
    const rule = await createRule(me);
    const confirmed = await me.post(`/recurring-rules/${rule.id}/confirm`, {
      date: "2026-01-10",
      today: "2026-02-15",
    });
    const res = await me.patch(`/recurring-rules/${rule.id}`, {
      amount: "600000",
      description: "Alquiler depto",
      today: "2026-02-15",
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body).toMatchObject({ id: rule.id, amount: "600000.00", hasHistory: true });

    expect(await pending(me, "2026-02-15")).toMatchObject([
      { date: "2026-02-10", amount: "600000.00", description: "Alquiler depto" },
    ]);
    const january = (await me.get("/expenses?month=2026-01")).body;
    expect(january).toEqual([confirmed.body]);
  });

  it("changes the schedule in place when the rule has no history", async () => {
    const rule = await createRule(me);
    const res = await me.patch(`/recurring-rules/${rule.id}`, {
      frequency: "monthly",
      day: 5,
      startDate: "2026-02-01",
      today: "2026-03-20",
    });
    expect(res.body).toMatchObject({ id: rule.id, day: 5, startDate: "2026-02-01" });
    expect(await pendingDates(me, "2026-03-20")).toEqual(["2026-02-05", "2026-03-05"]);
  });

  it("applies a schedule change on a rule with history from tomorrow on, never before", async () => {
    const rule = await createRule(me);
    for (const date of ["2026-01-10", "2026-02-10"]) {
      await me.post(`/recurring-rules/${rule.id}/confirm`, { date, today: "2026-03-15" });
    }
    // March 10 is still pending when the user moves the rent to the 5th, on March 15.
    const res = await me.patch(`/recurring-rules/${rule.id}`, {
      frequency: "monthly",
      day: 5,
      today: "2026-03-15",
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.id).not.toBe(rule.id);
    expect(res.body).toMatchObject({ day: 5, startDate: "2026-03-16", hasHistory: false });

    // Only the new rule is listed; the old one keeps its history and its pending March 10.
    expect((await me.get("/recurring-rules")).body).toEqual([res.body]);
    expect(await pendingDates(me, "2026-03-15")).toEqual(["2026-03-10"]);
    expect(await pendingDates(me, "2026-04-20")).toEqual(["2026-03-10", "2026-04-05"]);
  });

  it("treats a dismissal as history too", async () => {
    const rule = await createRule(me);
    await me.post(`/recurring-rules/${rule.id}/dismiss`, {
      date: "2026-01-10",
      today: "2026-01-20",
    });
    const res = await me.patch(`/recurring-rules/${rule.id}`, {
      frequency: "monthly",
      day: 5,
      today: "2026-01-20",
    });
    expect(res.body.id).not.toBe(rule.id);
    expect(await pendingDates(me, "2026-02-20")).toEqual(["2026-02-05"]);
  });

  it("doesn't move the start date of a rule with history", async () => {
    const rule = await createRule(me);
    await me.post(`/recurring-rules/${rule.id}/confirm`, {
      date: "2026-01-10",
      today: "2026-02-15",
    });
    const res = await me.patch(`/recurring-rules/${rule.id}`, {
      startDate: "2026-02-01",
      today: "2026-02-15",
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("RECURRING_START_LOCKED");
  });

  it.each([
    ["only today", { today: "2026-02-15" }],
    ["a day without its frequency", { day: 5, today: "2026-02-15" }],
    ["a weekly day above 7", { frequency: "weekly", day: 9, today: "2026-02-15" }],
    ["no today", { amount: "100" }],
  ])("rejects a patch with %s", async (_, body) => {
    const rule = await createRule(me);
    expect((await me.patch(`/recurring-rules/${rule.id}`, body)).status).toBe(400);
  });
});

describe("recurring rules: delete", () => {
  it("deletes a rule without confirmed expenses for real", async () => {
    const rule = await createRule(me);
    await me.post(`/recurring-rules/${rule.id}/dismiss`, {
      date: "2026-01-10",
      today: "2026-01-20",
    });
    expect((await me.delete(`/recurring-rules/${rule.id}`)).status).toBe(204);
    const rows = await db.select().from(recurringRules).where(eq(recurringRules.id, rule.id));
    expect(rows).toEqual([]);
  });

  it("archives a rule with confirmed expenses: hidden, no pending items, history kept", async () => {
    const rule = await createRule(me);
    await me.post(`/recurring-rules/${rule.id}/confirm`, {
      date: "2026-01-10",
      today: "2026-03-15",
    });
    expect((await me.delete(`/recurring-rules/${rule.id}`)).status).toBe(204);

    expect((await me.get("/recurring-rules")).body).toEqual([]);
    expect(await pendingDates(me, "2026-03-15")).toEqual([]);
    expect((await me.get("/expenses?month=2026-01")).body).toHaveLength(1);
    const [archived] = await db.select().from(recurringRules).where(eq(recurringRules.id, rule.id));
    expect(archived?.archivedAt).not.toBeNull();

    expect((await me.delete(`/recurring-rules/${rule.id}`)).status).toBe(404);
  });
});

describe("deleting a category used by recurring rules", () => {
  it("is blocked by a visible rule and reports it", async () => {
    await createRule(me);
    const res = await me.delete(`/categories/${ids.byName("Servicios")}`);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: "CATEGORY_HAS_EXPENSES",
      details: { expenseCount: 0, recurringRuleCount: 1 },
    });
  });

  it("moves the rules with moveTo", async () => {
    const rule = await createRule(me);
    const target = ids.byName("Comida");
    const res = await me.delete(`/categories/${ids.byName("Servicios")}?moveTo=${target}`);
    expect(res.status).toBe(204);
    expect((await me.get("/recurring-rules")).body).toMatchObject([
      { id: rule.id, categoryId: target },
    ]);
  });

  it("isn't blocked by hidden rules, which go to the fallback", async () => {
    const services = ids.byName("Servicios");
    const rule = await createRule(me);
    await me.post(`/recurring-rules/${rule.id}/dismiss`, {
      date: "2026-01-10",
      today: "2026-01-20",
    });
    // The schedule change hides the old rule; the new one goes to another category.
    await me.patch(`/recurring-rules/${rule.id}`, {
      frequency: "monthly",
      day: 5,
      categoryId: ids.byName("Comida"),
      today: "2026-01-20",
    });

    expect((await me.delete(`/categories/${services}`)).status).toBe(204);
    const [old] = await db.select().from(recurringRules).where(eq(recurringRules.id, rule.id));
    expect(old?.categoryId).toBe(ids.fallback);
  });
});

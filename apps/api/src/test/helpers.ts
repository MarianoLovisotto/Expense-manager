import { inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, expect } from "vitest";
import { createApp } from "../createApp.js";
import { db } from "../db/index.js";
import { user } from "../db/schema/index.js";

// The same Express app that runs in production, in memory: no port, no running server.
export const app = createApp();

// Better Auth rejects requests from other origins (CSRF protection), like a browser would.
const ORIGIN = process.env.BETTER_AUTH_URL ?? "http://localhost:5173";

const createdUserIds: string[] = [];

/**
 * Signs up a fresh user with a unique email and returns a client that keeps its session cookie.
 * Each test works with its own users, so tests never depend on each other or on existing data.
 */
export async function createTestUser(name = "Test") {
  const agent = request.agent(app);
  const email = `test-${randomUUID()}@test.local`;
  const res = await agent
    .post("/api/auth/sign-up/email")
    .set("Origin", ORIGIN)
    .send({ name, email, password: "password123" });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return clientFor(agent, (res.body as { user: { id: string } }).user.id);
}

/** Like createTestUser, but through "Probar la demo": an anonymous (demo) account, still empty. */
export async function createDemoUser() {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/sign-in/anonymous").set("Origin", ORIGIN);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return clientFor(agent, (res.body as { user: { id: string } }).user.id);
}

function clientFor(agent: ReturnType<typeof request.agent>, id: string) {
  createdUserIds.push(id);
  return {
    id,
    get: (path: string) => agent.get(`/api${path}`).set("Origin", ORIGIN),
    post: (path: string, body?: object) =>
      agent.post(`/api${path}`).set("Origin", ORIGIN).send(body),
    patch: (path: string, body?: object) =>
      agent.patch(`/api${path}`).set("Origin", ORIGIN).send(body),
    delete: (path: string) => agent.delete(`/api${path}`).set("Origin", ORIGIN),
  };
}

export type TestUser = Awaited<ReturnType<typeof createTestUser>>;

/** A request with no session. */
export const anonymous = () => request(app);

// Deleting the users cascades to their categories, expenses and rules.
afterAll(async () => {
  if (createdUserIds.length > 0) await db.delete(user).where(inArray(user.id, createdUserIds));
});

/** The user's categories by name, plus the fallback. */
export async function categoriesOf(client: TestUser) {
  const res = await client.get("/categories");
  const list = res.body as { id: string; name: string; isFallback: boolean }[];
  const byName = (name: string) => {
    const category = list.find((c) => c.name === name);
    if (!category) throw new Error(`No category named ${name}`);
    return category.id;
  };
  const fallback = list.find((c) => c.isFallback)?.id;
  if (!fallback) throw new Error("No fallback category");
  return { list, byName, fallback };
}

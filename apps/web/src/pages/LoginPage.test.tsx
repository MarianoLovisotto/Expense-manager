import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { GuestRoute } from "../components/GuestRoute";
import { authClient } from "../lib/authClient";
import { renderWithQuery } from "../test/render";
import { server } from "../test/server";
import { LoginPage } from "./LoginPage";

const demoUser = {
  id: "demo-user",
  name: "Demo",
  email: "temp-demo@demo.invalid",
  emailVerified: false,
  isAnonymous: true,
  createdAt: "2026-12-14T12:00:00.000Z",
  updatedAt: "2026-12-14T12:00:00.000Z",
};
const demoSession = {
  id: "demo-session",
  userId: demoUser.id,
  token: "token",
  expiresAt: "2026-12-21T12:00:00.000Z",
  createdAt: "2026-12-14T12:00:00.000Z",
  updatedAt: "2026-12-14T12:00:00.000Z",
};

let signedIn = false;
let requests: string[] = [];

/**
 * Better Auth's session and anonymous sign-in, plus our seed endpoint with the given answers.
 * The auth handlers match any origin ("*"): Better Auth's client reads BETTER_AUTH_URL from the
 * environment when it's set, and in a full `npm test` run the API tests' setup has set it.
 */
function mockDemo(seedStatuses: number[] = [204]) {
  server.use(
    http.get("*/api/auth/get-session", () =>
      HttpResponse.json(signedIn ? { user: demoUser, session: demoSession } : null),
    ),
    http.post("*/api/auth/sign-in/anonymous", () => {
      requests.push("sign-in");
      signedIn = true;
      return HttpResponse.json({ token: demoSession.token, user: demoUser });
    }),
    http.post("/api/demo/seed", async ({ request }) => {
      const { today } = (await request.json()) as { today: string };
      requests.push(`seed ${today}`);
      const status = seedStatuses.shift() ?? 204;
      return status === 204
        ? new HttpResponse(null, { status })
        : HttpResponse.json({ error: { code: "INTERNAL_ERROR", message: "Boom" } }, { status });
    }),
  );
}

function renderLogin() {
  return renderWithQuery(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>
        <Route path="/" element={<p>Inicio de la app</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const TODAY_RE = /^seed \d{4}-\d{2}-\d{2}$/;

beforeEach(async () => {
  signedIn = false;
  requests = [];
  // The session lives in a module-level store shared by every test: reset it to "signed out".
  server.use(http.get("*/api/auth/get-session", () => HttpResponse.json(null)));
  authClient.$store.notify("$sessionSignal");
  await waitFor(() => expect(authClient.$store.atoms.session?.get().data).toBeNull());
});

describe("LoginPage: Probar la demo", () => {
  it("signs in as a demo account, loads the sample data and only then opens the app", async () => {
    mockDemo();
    const { user } = renderLogin();

    await user.click(await screen.findByRole("button", { name: "Probar la demo" }));

    expect(await screen.findByText("Inicio de la app")).toBeInTheDocument();
    expect(requests).toHaveLength(2);
    expect(requests[0]).toBe("sign-in");
    expect(requests[1]).toMatch(TODAY_RE);
  });

  it("stays on the page if the data fails to load, and the retry doesn't create another account", async () => {
    mockDemo([500, 204]);
    const { user } = renderLogin();

    await user.click(await screen.findByRole("button", { name: "Probar la demo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudieron cargar los datos de ejemplo",
    );
    // There's a session by now, but the page is still here to show the error.
    await waitFor(() => expect(authClient.$store.atoms.session?.get().data).not.toBeNull());
    expect(screen.queryByText("Inicio de la app")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Probar la demo" }));
    expect(await screen.findByText("Inicio de la app")).toBeInTheDocument();
    expect(requests.filter((r) => r === "sign-in")).toHaveLength(1);
    expect(requests.filter((r) => TODAY_RE.test(r))).toHaveLength(2);
  });

  it("explains when the demo is not available", async () => {
    mockDemo();
    server.use(
      http.post("*/api/auth/sign-in/anonymous", () =>
        HttpResponse.json(
          { code: "DEMO_UNAVAILABLE", message: "Too many active demo accounts" },
          { status: 503 },
        ),
      ),
    );
    const { user } = renderLogin();

    await user.click(await screen.findByRole("button", { name: "Probar la demo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "La demo no está disponible en este momento",
    );
    expect(requests).toHaveLength(0);
  });
});

import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { categories, otros, transporte } from "../../test/fixtures";
import { renderWithQuery } from "../../test/render";
import { server } from "../../test/server";
import { PendingRecurring } from "./PendingRecurring";

const RULE_ID = "01a2682f-3000-7000-8000-000000000001";
const TODAY = "2026-03-20";

const item = (date: string, overrides: object = {}) => ({
  ruleId: RULE_ID,
  date,
  description: "Pádel",
  amount: "15000.00",
  categoryId: transporte.id,
  ...overrides,
});

/** Serves `items` as the pending list and records what confirm and dismiss receive. */
function mockPending(initial: ReturnType<typeof item>[]) {
  let items = initial;
  const calls: { action: string; body: unknown }[] = [];
  const resolve = (action: string) =>
    http.post(`/api/recurring-rules/:id/${action}`, async ({ request }) => {
      const body = (await request.json()) as { date: string; amount?: string };
      calls.push({ action, body });
      items = items.filter((i) => i.date !== body.date);
      if (action === "dismiss") return new HttpResponse(null, { status: 204 });
      return HttpResponse.json(
        {
          id: "01a2682f-4000-7000-8000-000000000001",
          description: "Pádel",
          amount: body.amount ?? "15000.00",
          date: body.date,
          categoryId: transporte.id,
        },
        { status: 201 },
      );
    });
  server.use(
    http.get("/api/recurring-rules/pending", ({ request }) => {
      expect(new URL(request.url).searchParams.get("today")).toBe(TODAY);
      return HttpResponse.json(items);
    }),
    resolve("confirm"),
    resolve("dismiss"),
  );
  return calls;
}

const renderPending = () =>
  renderWithQuery(<PendingRecurring today={TODAY} categories={categories} />);

describe("PendingRecurring", () => {
  it("renders nothing when there's nothing pending", async () => {
    mockPending([]);
    const { container } = renderPending();
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("lists the items with their date, category and estimated amount", async () => {
    mockPending([item("2026-03-13"), item("2025-12-26", { categoryId: otros.id })]);
    renderPending();
    expect(await screen.findByText("Pendientes de confirmar")).toBeInTheDocument();
    expect(screen.getByText("Viernes, 13 de marzo · Transporte")).toBeInTheDocument();
    // An item from another year shows the year.
    expect(screen.getByText("Viernes, 26 de diciembre de 2025 · Otros")).toBeInTheDocument();
    expect(screen.getAllByText("$ 15.000,00")).toHaveLength(2);
  });

  it("confirms with one click, using the estimate", async () => {
    const calls = mockPending([item("2026-03-13"), item("2026-03-20")]);
    const { user } = renderPending();
    const [first] = await screen.findAllByRole("listitem");
    await user.click(within(first!).getByRole("button", { name: "Confirmar" }));

    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    expect(calls).toEqual([{ action: "confirm", body: { date: "2026-03-13", today: TODAY } }]);
  });

  it("confirms with a corrected amount typed Argentine-style", async () => {
    const calls = mockPending([item("2026-03-13")]);
    const { user } = renderPending();
    await user.click(await screen.findByRole("button", { name: "Otro monto" }));

    const amount = screen.getByLabelText("Monto real de Pádel");
    expect(amount).toHaveValue("15000,00");
    await user.clear(amount);
    await user.type(amount, "17.500");
    await user.click(screen.getByRole("button", { name: "Confirmar" }));

    await waitFor(() =>
      expect(calls).toEqual([
        { action: "confirm", body: { date: "2026-03-13", today: TODAY, amount: "17500" } },
      ]),
    );
  });

  it("rejects an invalid corrected amount without calling the API", async () => {
    const calls = mockPending([item("2026-03-13")]);
    const { user } = renderPending();
    await user.click(await screen.findByRole("button", { name: "Otro monto" }));
    await user.clear(screen.getByLabelText("Monto real de Pádel"));
    await user.type(screen.getByLabelText("Monto real de Pádel"), "0");
    await user.click(screen.getByRole("button", { name: "Confirmar" }));

    expect(await screen.findByText("El monto tiene que ser mayor a 0")).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it("dismisses an item", async () => {
    const calls = mockPending([item("2026-03-13")]);
    const { user, container } = renderPending();
    await user.click(await screen.findByRole("button", { name: "Descartar" }));
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(calls).toEqual([{ action: "dismiss", body: { date: "2026-03-13", today: TODAY } }]);
  });

  it("shows the first 5 items and the rest on demand", async () => {
    const dates = ["01-02", "01-09", "01-16", "01-23", "01-30", "02-06", "02-13"];
    mockPending(dates.map((d) => item(`2026-${d}`)));
    const { user } = renderPending();
    expect(await screen.findAllByRole("listitem")).toHaveLength(5);
    await user.click(screen.getByRole("button", { name: "Ver los 7 pendientes" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(7);
  });
});

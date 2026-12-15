import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { categories, comida, otros } from "../../test/fixtures";
import { renderWithQuery } from "../../test/render";
import { server } from "../../test/server";
import { DeleteCategoryDialog } from "./DeleteCategoryDialog";

const NEW_ID = "01a2682f-2000-7000-8000-000000000001";

/** DELETE handler that answers 409 without moveTo (the category has 3 expenses). */
function mockDeleteWithExpenses(details: object = { expenseCount: 3 }) {
  const moveTargets: (string | null)[] = [];
  server.use(
    http.delete("/api/categories/:id", ({ request }) => {
      const moveTo = new URL(request.url).searchParams.get("moveTo");
      moveTargets.push(moveTo);
      if (!moveTo) {
        return HttpResponse.json(
          {
            error: {
              code: "CATEGORY_HAS_EXPENSES",
              message: "The category has expenses",
              details,
            },
          },
          { status: 409 },
        );
      }
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return moveTargets;
}

function renderDialog() {
  const onClose = vi.fn();
  const view = renderWithQuery(
    <DeleteCategoryDialog category={comida} categories={categories} onClose={onClose} />,
  );
  return { ...view, onClose };
}

describe("DeleteCategoryDialog", () => {
  it("deletes right away when the category has no expenses", async () => {
    server.use(http.delete("/api/categories/:id", () => new HttpResponse(null, { status: 204 })));
    const { user, onClose } = renderDialog();
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("asks where to move the expenses on CATEGORY_HAS_EXPENSES, with the fallback preselected", async () => {
    const moveTargets = mockDeleteWithExpenses();
    const { user, onClose } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText("3 gastos")).toBeInTheDocument();

    const target = screen.getByLabelText("Mover a");
    expect(target).toHaveValue(otros.id);
    // The category being deleted isn't offered as a destination.
    expect(screen.queryByRole("option", { name: comida.name })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Mover y eliminar" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(moveTargets).toEqual([null, otros.id]);
  });

  it("can create a new destination category on the spot", async () => {
    const moveTargets = mockDeleteWithExpenses();
    server.use(
      http.post("/api/categories", async ({ request }) => {
        const { name } = (await request.json()) as { name: string };
        return HttpResponse.json(
          { id: NEW_ID, name, color: null, isFallback: false },
          { status: 201 },
        );
      }),
    );
    const { user, onClose } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    await user.selectOptions(await screen.findByLabelText("Mover a"), "__new__");
    await user.type(screen.getByLabelText("Nombre de la nueva categoría"), "Varios");
    await user.click(screen.getByRole("button", { name: "Mover y eliminar" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(moveTargets).toEqual([null, NEW_ID]);
  });
});

describe("DeleteCategoryDialog with recurring expenses", () => {
  it.each([
    [{ expenseCount: 3, recurringRuleCount: 1 }, ["3 gastos", "1 gasto recurrente"]],
    [{ expenseCount: 0, recurringRuleCount: 2 }, ["2 gastos recurrentes"]],
  ])("says what has to move (%o)", async (details, texts) => {
    mockDeleteWithExpenses(details);
    const { user } = renderDialog();
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    for (const text of texts) expect(await screen.findByText(text)).toBeInTheDocument();
    if (details.expenseCount === 0) expect(screen.queryByText(/^0 gastos/)).not.toBeInTheDocument();
  });
});

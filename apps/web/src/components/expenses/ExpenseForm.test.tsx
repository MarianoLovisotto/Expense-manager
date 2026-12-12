import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiRequestError } from "../../lib/apiClient";
import { categories, comida, otros, transporte } from "../../test/fixtures";
import { ExpenseForm } from "./ExpenseForm";

const rules = [{ normalizedName: "supermercado", categoryId: comida.id }];

function renderForm(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  render(
    <ExpenseForm
      mode="create"
      defaultValues={{ description: "", amount: "", date: "2026-03-10", categoryId: otros.id }}
      categories={categories}
      rules={rules}
      onSubmit={onSubmit}
    />,
  );
  return {
    user: userEvent.setup(),
    onSubmit,
    description: screen.getByLabelText("Descripción"),
    amount: screen.getByLabelText("Monto"),
    category: screen.getByLabelText("Categoría"),
    submit: screen.getByRole("button", { name: "Agregar gasto" }),
  };
}

describe("ExpenseForm (create)", () => {
  it("preselects the fallback, then the category from the matching rule", async () => {
    const { user, description, category } = renderForm();
    expect(category).toHaveValue(otros.id);

    // The rule is looked up normalized: case and extra spaces don't matter.
    await user.type(description, "  SUPERMERCADO");
    expect(category).toHaveValue(comida.id);
  });

  it("keeps a category chosen by hand while the user keeps typing", async () => {
    const { user, description, category } = renderForm();
    await user.selectOptions(category, transporte.id);
    await user.type(description, "Supermercado");
    expect(category).toHaveValue(transporte.id);
  });

  it("sends the amount in API format and resets after creating", async () => {
    const { user, onSubmit, description, amount, category, submit } = renderForm();
    await user.type(description, "Supermercado");
    await user.type(amount, "1.500,50");
    await user.click(submit);

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        description: "Supermercado",
        amount: "1500.50",
        date: "2026-03-10",
        categoryId: comida.id,
      }),
    );
    await waitFor(() => expect(description).toHaveValue(""));
    expect(category).toHaveValue(otros.id);
  });

  it("shows validation errors only on submit and clears them while typing", async () => {
    const { user, onSubmit, description, amount, submit } = renderForm();
    await user.type(description, "Pan");
    await user.type(amount, "abc");
    expect(screen.queryByText(/monto válido/)).not.toBeInTheDocument();

    await user.click(submit);
    expect(await screen.findByText(/monto válido/)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(amount, "1");
    expect(screen.queryByText(/monto válido/)).not.toBeInTheDocument();
  });

  it("shows INVALID_CATEGORY from the API under the category field", async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new ApiRequestError(400, "INVALID_CATEGORY", "Category not found"));
    const { user, description, amount, submit } = renderForm(onSubmit);
    await user.type(description, "Pan");
    await user.type(amount, "100");
    await user.click(submit);
    expect(
      await screen.findByText("La categoría elegida ya no existe. Elegí otra."),
    ).toBeInTheDocument();
  });
});

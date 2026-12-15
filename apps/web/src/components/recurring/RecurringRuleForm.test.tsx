import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { categories, otros, transporte } from "../../test/fixtures";
import { RecurringRuleForm, type RecurringRuleFormInput } from "./RecurringRuleForm";

const createDefaults: RecurringRuleFormInput = {
  description: "",
  amount: "",
  categoryId: otros.id,
  frequency: "monthly",
  day: "20",
  startDate: "2026-03-20",
};

function renderForm(props: Partial<React.ComponentProps<typeof RecurringRuleForm>> = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <RecurringRuleForm
      mode="create"
      defaultValues={createDefaults}
      categories={categories}
      onSubmit={onSubmit}
      {...props}
    />,
  );
  return { user: userEvent.setup(), onSubmit };
}

describe("RecurringRuleForm", () => {
  it("creates a monthly rule with the amount in API format and the day as a number", async () => {
    const { user, onSubmit } = renderForm();
    await user.type(screen.getByLabelText("Descripción"), "Alquiler");
    await user.type(screen.getByLabelText("Monto estimado"), "500.000");
    await user.selectOptions(screen.getByLabelText("Categoría"), transporte.id);
    await user.selectOptions(screen.getByLabelText("Día del mes"), "10");
    await user.click(screen.getByRole("button", { name: "Crear recurrente" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        description: "Alquiler",
        amount: "500000",
        categoryId: transporte.id,
        frequency: "monthly",
        day: 10,
        startDate: "2026-03-20",
      }),
    );
  });

  it("switches to weekdays, preselecting the start date's weekday", async () => {
    const { user, onSubmit } = renderForm();
    await user.selectOptions(screen.getByLabelText("Frecuencia"), "weekly");
    // 2026-03-20 is a Friday.
    expect(screen.getByLabelText("Día de la semana")).toHaveValue("5");
    expect(screen.queryByRole("option", { name: "31" })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Descripción"), "Pádel");
    await user.type(screen.getByLabelText("Monto estimado"), "15000");
    await user.click(screen.getByRole("button", { name: "Crear recurrente" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ frequency: "weekly", day: 5 }),
      ),
    );
  });

  it("explains what happens on days a month doesn't have", async () => {
    const { user } = renderForm();
    expect(screen.queryByText(/el último día del mes/)).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Día del mes"), "31");
    expect(screen.getByText(/el último día del mes/)).toBeInTheDocument();
  });

  it("shows the validation messages in Spanish", async () => {
    const { user, onSubmit } = renderForm();
    await user.click(screen.getByRole("button", { name: "Crear recurrente" }));
    expect(await screen.findByText("Ingresá una descripción")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("locks the start date of a rule with history and explains a schedule change", async () => {
    const { user } = renderForm({
      mode: "edit",
      hasHistory: true,
      defaultValues: { ...createDefaults, description: "Alquiler", amount: "500000,00", day: "10" },
    });
    expect(screen.getByLabelText("Desde")).toHaveAttribute("readonly");
    expect(screen.getByText(/su inicio no se puede cambiar/)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Día del mes"), "5");
    expect(
      screen.getByText("El nuevo día rige desde mañana. Lo que ya pasó queda como estaba."),
    ).toBeInTheDocument();
  });
});

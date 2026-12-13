import { zodResolver } from "@hookform/resolvers/zod";
import { categoryInputSchema, type CategoryInput } from "@expense-manager/shared";
import { useForm } from "react-hook-form";
import { useCreateCategory } from "../../hooks/useCategories";
import { apiErrorMessage, isApiError } from "../../lib/apiErrors";
import { Button } from "../Button";
import { FormError } from "../FormError";
import { FormField } from "../FormField";

export function CreateCategoryForm() {
  const createCategory = useCreateCategory();
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CategoryInput>({
    resolver: zodResolver(categoryInputSchema),
    // Validate only on submit. React Hook Form's default re-validates on every keystroke after
    // the first submit, so clearing the field brings the error back without trying again.
    reValidateMode: "onSubmit",
    defaultValues: { name: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createCategory.mutateAsync(values);
      reset();
    } catch (error) {
      // A duplicate name belongs to the field; anything else is a form-level error.
      setError(isApiError(error, "CATEGORY_NAME_TAKEN") ? "name" : "root", {
        message: apiErrorMessage(error),
      });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-2">
      <FormError message={errors.root?.message} />
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <FormField
            label="Nueva categoría"
            hideLabel
            placeholder="Nueva categoría"
            autoComplete="off"
            error={errors.name?.message}
            {...register("name", { onChange: () => clearErrors("name") })}
          />
        </div>
        <Button type="submit" variant="primary" disabled={isSubmitting} className="py-2">
          {isSubmitting ? "Agregando…" : "Agregar"}
        </Button>
      </div>
    </form>
  );
}

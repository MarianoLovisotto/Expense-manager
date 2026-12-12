import { zodResolver } from "@hookform/resolvers/zod";
import { categoryInputSchema, type Category, type CategoryInput } from "@expense-manager/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useRenameCategory } from "../../hooks/useCategories";
import { apiErrorMessage, isApiError } from "../../lib/apiErrors";
import { Button } from "../Button";
import { FormError } from "../FormError";
import { FormField } from "../FormField";

type CategoryRowProps = {
  category: Category;
  onDelete: (category: Category) => void;
};

export function CategoryRow({ category, onDelete }: CategoryRowProps) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <li className="px-4 py-3">
      {isEditing ? (
        <RenameCategoryForm category={category} onDone={() => setIsEditing(false)} />
      ) : (
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-900">{category.name}</span>
            {category.isFallback && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                Comodín
              </span>
            )}
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" onClick={() => setIsEditing(true)}>
              Renombrar
            </Button>
            {/* The fallback can't be deleted (the API answers 409 CATEGORY_PROTECTED anyway). */}
            {!category.isFallback && (
              <Button
                variant="ghost"
                onClick={() => onDelete(category)}
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                Eliminar
              </Button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

type RenameCategoryFormProps = { category: Category; onDone: () => void };

function RenameCategoryForm({ category, onDone }: RenameCategoryFormProps) {
  const renameCategory = useRenameCategory();
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<CategoryInput>({
    resolver: zodResolver(categoryInputSchema),
    // Validate only on submit. React Hook Form's default re-validates on every keystroke after
    // the first submit, so clearing the field brings the error back without trying again.
    reValidateMode: "onSubmit",
    defaultValues: { name: category.name },
  });

  const onSubmit = handleSubmit(async ({ name }) => {
    // Nothing changed: skip the request. A change in case only ("comida" → "Comida") is a
    // real rename, and the API allows it because the category doesn't clash with itself.
    if (name === category.name) return onDone();
    try {
      await renameCategory.mutateAsync({ id: category.id, input: { name } });
      onDone();
    } catch (error) {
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
            label={`Nuevo nombre para ${category.name}`}
            hideLabel
            autoFocus
            autoComplete="off"
            error={errors.name?.message}
            onKeyDown={(event) => {
              if (event.key === "Escape") onDone();
            }}
            {...register("name", { onChange: () => clearErrors("name") })}
          />
        </div>
        <Button type="submit" variant="primary" disabled={isSubmitting} className="py-2">
          {isSubmitting ? "Guardando…" : "Guardar"}
        </Button>
        <Button onClick={onDone} disabled={isSubmitting} className="py-2">
          Cancelar
        </Button>
      </div>
    </form>
  );
}

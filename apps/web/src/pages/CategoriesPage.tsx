import type { Category } from "@expense-manager/shared";
import { useState } from "react";
import { Button } from "../components/Button";
import { CategoryRow } from "../components/categories/CategoryRow";
import { CreateCategoryForm } from "../components/categories/CreateCategoryForm";
import { DeleteCategoryDialog } from "../components/categories/DeleteCategoryDialog";
import { useCategories } from "../hooks/useCategories";
import { apiErrorMessage } from "../lib/apiErrors";

export function CategoriesPage() {
  const { data: categories, isPending, isError, error, refetch } = useCategories();
  const [toDelete, setToDelete] = useState<Category | null>(null);

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900">Categorías</h1>
      <p className="mt-2 text-slate-600">
        La categoría <strong>comodín</strong> recibe los gastos que no tienen otra. Podés
        renombrarla, pero no eliminarla.
      </p>

      <section className="mt-8 flex flex-col gap-4">
        <CreateCategoryForm />

        {isPending ? (
          <p className="text-slate-600">Cargando categorías…</p>
        ) : isError ? (
          <div className="flex items-center gap-3">
            <p role="alert" className="text-red-700">
              {apiErrorMessage(error)}
            </p>
            <Button onClick={() => void refetch()}>Reintentar</Button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {categories.map((category) => (
              <CategoryRow key={category.id} category={category} onDelete={setToDelete} />
            ))}
          </ul>
        )}
      </section>

      {toDelete && categories && (
        <DeleteCategoryDialog
          // key: a fresh dialog (and fresh state) for each category.
          key={toDelete.id}
          category={toDelete}
          categories={categories}
          onClose={() => setToDelete(null)}
        />
      )}
    </div>
  );
}

import { useNavigate } from "react-router";
import { authClient } from "../lib/authClient";

// Home provisoria: se reemplaza en la Etapa 3 por el calendario y los gastos.
export function HomePage() {
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();

  async function handleSignOut() {
    await authClient.signOut();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <span className="font-semibold text-emerald-700">Expense Manager</span>
        <button
          type="button"
          onClick={handleSignOut}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Cerrar sesión
        </button>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-2xl font-bold text-slate-900">Hola, {session?.user.name}</h1>
        <p className="mt-2 text-slate-600">Acá van a estar el calendario y tus gastos.</p>
      </main>
    </div>
  );
}

import { useQueryClient } from "@tanstack/react-query";
import { Suspense } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import { authClient } from "../lib/authClient";
import { Button } from "./Button";

const NAV_LINKS = [
  { to: "/", label: "Inicio" },
  { to: "/statistics", label: "Estadísticas" },
  { to: "/summaries", label: "Resúmenes" },
  { to: "/categories", label: "Categorías" },
];

// Shell of the authenticated pages: header with navigation and sign-out.
export function AppLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function handleSignOut() {
    await authClient.signOut();
    // Drop every cached query: if another user signs in on this tab, they must not see
    // the previous user's data, even for a moment.
    queryClient.clear();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-6">
            <span className="font-semibold text-emerald-700">Expense Manager</span>
            <nav className="flex gap-1">
              {NAV_LINKS.map(({ to, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  end
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-1.5 text-sm font-medium ${
                      isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
          <Button onClick={handleSignOut}>Cerrar sesión</Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">
        {/* While a lazy page downloads, the header stays and only the content waits. */}
        <Suspense fallback={<p className="text-slate-600">Cargando…</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}

import { useQueryClient } from "@tanstack/react-query";
import { Suspense } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import { authClient } from "../lib/authClient";
import { Button } from "./Button";
import { DemoNotice } from "./DemoNotice";
import { ChartIcon, HomeIcon, RepeatIcon, SummaryIcon, TagIcon } from "./NavIcons";

const NAV_LINKS = [
  { to: "/", label: "Inicio", Icon: HomeIcon },
  { to: "/statistics", label: "Estadísticas", Icon: ChartIcon },
  { to: "/summaries", label: "Resúmenes", Icon: SummaryIcon },
  { to: "/recurring", label: "Recurrentes", Icon: RepeatIcon },
  { to: "/categories", label: "Categorías", Icon: TagIcon },
];

// Shell of the authenticated pages. From tablets up, navigation lives in the header; on phones
// it moves to a tab bar fixed at the bottom, within thumb reach, and the header keeps only the
// app name and sign-out. Only one of the two navs is displayed at a time.
export function AppLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session, refetch: refetchSession } = authClient.useSession();
  const isDemo = session?.user.isAnonymous === true;

  async function leave(to: "/login" | "/register") {
    if (isDemo) {
      // A demo account has no password: once the visitor leaves, nobody can get back in. It's
      // deleted right away (with its data and sessions) instead of waiting for the cleanup,
      // which also frees a place under the cap of active demos.
      const { error } = await authClient.deleteAnonymousUser();
      if (error) await authClient.signOut();
    } else {
      await authClient.signOut();
    }
    // Wait until useSession knows the user is gone. Signing out only starts a session refetch
    // in the background: navigating before it lands lets GuestRoute see the old session,
    // bounce to the home page and fire its queries, which fail with 401.
    await refetchSession();
    // Drop every cached query: if another user signs in on this tab, they must not see
    // the previous user's data, even for a moment.
    queryClient.clear();
    navigate(to, { replace: true });
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="relative mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <span className="font-semibold whitespace-nowrap text-emerald-700">
              Expense Manager
            </span>
            <nav aria-label="Principal" className="hidden gap-1 md:flex">
              {NAV_LINKS.map(({ to, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  end
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap ${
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
          <div className="flex items-center gap-3">
            {isDemo && <DemoNotice onCreateAccount={() => leave("/register")} />}
            {isDemo ? (
              // On phones the header has room for "Salir" only; the label keeps the full name.
              <Button onClick={() => leave("/login")} aria-label="Salir de la demo">
                <span className="md:hidden">Salir</span>
                <span className="hidden whitespace-nowrap md:inline">Salir de la demo</span>
              </Button>
            ) : (
              <Button onClick={() => leave("/login")}>
                <span className="whitespace-nowrap">Cerrar sesión</span>
              </Button>
            )}
          </div>
        </div>
      </header>
      {/* On phones, the bottom padding keeps the last content above the tab bar. */}
      <main className="mx-auto max-w-5xl px-4 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-6 md:py-10">
        {/* While a lazy page downloads, the header stays and only the content waits. */}
        <Suspense fallback={<p className="text-slate-600">Cargando…</p>}>
          <Outlet />
        </Suspense>
      </main>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-5">
          {NAV_LINKS.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 py-2 text-xs ${
                    isActive ? "font-semibold text-emerald-700" : "font-medium text-slate-500"
                  }`
                }
              >
                <Icon className="size-6" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

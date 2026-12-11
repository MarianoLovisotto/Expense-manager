import { Navigate, Outlet, useLocation } from "react-router";
import { authClient } from "../lib/authClient";
import { FullPageMessage } from "./FullPageMessage";

// Solo deja pasar con sesión. Si no hay, manda al login y recuerda a dónde quería ir el usuario.
export function ProtectedRoute() {
  const { data: session, isPending } = authClient.useSession();
  const location = useLocation();

  if (isPending) return <FullPageMessage>Cargando…</FullPageMessage>;
  // Hay que chequear session?.user, no solo session.
  if (!session?.user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

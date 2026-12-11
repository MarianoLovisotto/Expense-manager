import { Navigate, Outlet, useLocation } from "react-router";
import { authClient } from "../lib/authClient";
import { FullPageMessage } from "./FullPageMessage";

// Only lets through with a session. Otherwise redirects to login, remembering where the user was going.
export function ProtectedRoute() {
  const { data: session, isPending } = authClient.useSession();
  const location = useLocation();

  if (isPending) return <FullPageMessage>Cargando…</FullPageMessage>;
  // Check session?.user, not just session.
  if (!session?.user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

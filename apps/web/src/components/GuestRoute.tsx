import { Navigate, Outlet } from "react-router";
import { authClient } from "../lib/authClient";
import { FullPageMessage } from "./FullPageMessage";

// Para login y registro: si ya hay sesión, no tiene sentido mostrarlos.
export function GuestRoute() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <FullPageMessage>Cargando…</FullPageMessage>;
  if (session?.user) return <Navigate to="/" replace />;
  return <Outlet />;
}

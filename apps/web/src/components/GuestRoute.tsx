import { Navigate, Outlet } from "react-router";
import { authClient } from "../lib/authClient";
import { FullPageMessage } from "./FullPageMessage";

// For login and sign-up: if there is already a session, there's no point showing them.
export function GuestRoute() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <FullPageMessage>Cargando…</FullPageMessage>;
  if (session?.user) return <Navigate to="/" replace />;
  return <Outlet />;
}

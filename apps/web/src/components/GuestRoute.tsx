import { useState } from "react";
import { Navigate, Outlet } from "react-router";
import type { GuestRouteContext } from "../hooks/useGuestRoute";
import { authClient } from "../lib/authClient";
import { FullPageMessage } from "./FullPageMessage";

// For login and sign-up: if there is already a session, there's no point showing them.
// A page can hold the redirect while it finishes something after signing in (see useGuestRoute).
export function GuestRoute() {
  const { data: session, isPending } = authClient.useSession();
  const [held, holdRedirect] = useState(false);

  if (isPending && !held) return <FullPageMessage>Cargando…</FullPageMessage>;
  if (session?.user && !held) return <Navigate to="/" replace />;
  return <Outlet context={{ holdRedirect } satisfies GuestRouteContext} />;
}

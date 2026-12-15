import { DEMO_LIFETIME_HOURS, todayLocal } from "@expense-manager/shared";
import { useState } from "react";
import { useNavigate } from "react-router";
import { seedDemo } from "../api/demo";
import { authClient } from "../lib/authClient";
import { authErrorMessage } from "../lib/authErrors";
import { FormError } from "./FormError";
import { useGuestRoute } from "../hooks/useGuestRoute";

const SEED_ERROR = "No se pudieron cargar los datos de ejemplo. Probá de nuevo.";

/**
 * "Probar la demo": creates a demo account (Better Auth, anonymous sign-in) and fills it with
 * sample data dated around today, as the browser sees it. Two requests: if the second one fails,
 * the visitor stays here and a retry only loads the data again, without creating another account.
 */
export function DemoButton() {
  const navigate = useNavigate();
  const { holdRedirect } = useGuestRoute();
  const { data: session } = authClient.useSession();
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string>();

  async function start() {
    setIsStarting(true);
    setError(undefined);
    holdRedirect(true);

    if (!session?.user) {
      const { error: signInError } = await authClient.signIn.anonymous();
      if (signInError) {
        setError(authErrorMessage(signInError));
        setIsStarting(false);
        holdRedirect(false);
        return;
      }
    }

    try {
      await seedDemo(todayLocal());
      navigate("/", { replace: true });
    } catch {
      setError(SEED_ERROR);
      setIsStarting(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <FormError message={error} />
      <button
        type="button"
        onClick={start}
        disabled={isStarting}
        className="rounded-lg border border-emerald-600 px-4 py-2 font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isStarting ? "Preparando la demo…" : "Probar la demo"}
      </button>
      <p className="text-center text-xs text-slate-500">
        Sin registrarte, con datos de ejemplo. La cuenta se borra en {DEMO_LIFETIME_HOURS} horas.
      </p>
    </div>
  );
}

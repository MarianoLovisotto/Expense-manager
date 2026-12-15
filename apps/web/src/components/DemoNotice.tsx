import { DEMO_LIFETIME_HOURS } from "@expense-manager/shared";

const MESSAGE = `Estás usando una cuenta demo con datos de ejemplo. Se borra a las ${DEMO_LIFETIME_HOURS} horas de crearla.`;

/**
 * Header notice for demo accounts, next to the sign-out button (where account information
 * usually goes). The header is full with five navigation links, so at every width it's a
 * "Demo" tag that opens the details (a native <details>: keyboard and screen readers work
 * without extra code).
 */
export function DemoNotice({ onCreateAccount }: { onCreateAccount: () => void }) {
  const createAccount = (
    <button
      type="button"
      onClick={onCreateAccount}
      className="font-semibold text-emerald-700 hover:underline"
    >
      Crear cuenta
    </button>
  );

  return (
    // Not `relative`: the panel is positioned against the header row. On phones it spans the
    // screen width under the header; from larger screens up it hangs from the right edge.
    <details>
      <summary className="cursor-pointer list-none rounded-full bg-amber-50 px-2.5 py-1 text-sm font-medium whitespace-nowrap text-amber-800 ring-1 ring-amber-200 [&::-webkit-details-marker]:hidden">
        Demo
      </summary>
      <div className="absolute inset-x-4 top-full z-20 mt-1 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700 shadow-lg sm:right-6 sm:left-auto sm:w-80">
        <p className="mb-2">{MESSAGE}</p>
        {createAccount}
      </div>
    </details>
  );
}

import { DEMO_LIFETIME_HOURS } from "@expense-manager/shared";

const MESSAGE = `Estás usando una cuenta demo con datos de ejemplo. Se borra a las ${DEMO_LIFETIME_HOURS} horas de crearla.`;

/**
 * Header notice for demo accounts, next to the sign-out button (where account information
 * usually goes). From tablets up it's shown in full; on phones the header has no room, so it
 * collapses into a "Demo" tag that opens the details (a native <details>: keyboard and screen
 * readers work without extra code).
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
    <>
      <p className="hidden items-center gap-3 text-sm md:flex">
        <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-800 ring-1 ring-amber-200">
          Cuenta demo · se borra en {DEMO_LIFETIME_HOURS} h
        </span>
        {createAccount}
      </p>
      {/* Not `relative`: the panel is positioned against the header row, so it spans the
          screen width under the header instead of hanging off the tag's edge. */}
      <details className="md:hidden">
        <summary className="cursor-pointer list-none rounded-full bg-amber-50 px-2.5 py-1 text-sm font-medium text-amber-800 ring-1 ring-amber-200 [&::-webkit-details-marker]:hidden">
          Demo
        </summary>
        <div className="absolute inset-x-4 top-full z-20 mt-1 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700 shadow-lg">
          <p className="mb-2">{MESSAGE}</p>
          {createAccount}
        </div>
      </details>
    </>
  );
}

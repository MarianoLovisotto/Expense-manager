import { authClient } from "../lib/authClient";

// Temporary home page: replaced in stage 3 by the calendar and expenses.
export function HomePage() {
  const { data: session } = authClient.useSession();

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">Hola, {session?.user.name}</h1>
      <p className="mt-2 text-slate-600">Acá van a estar el calendario y tus gastos.</p>
    </>
  );
}

import { healthResponseSchema } from "@expense-manager/shared";
import { useEffect, useState } from "react";

type ApiStatus = "checking" | "ok" | "error";

// Pantalla provisoria: verifica que front, API y paquete compartido estén conectados.
// Se reemplaza en la Etapa 3 (y el fetch pasa a TanStack Query).
export function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => {
        healthResponseSchema.parse(data);
        setApiStatus("ok");
      })
      .catch(() => setApiStatus("error"));
  }, []);

  const label = {
    checking: "Verificando API…",
    ok: "API conectada",
    error: "No se pudo conectar con la API",
  }[apiStatus];

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50">
      <h1 className="text-3xl font-bold text-slate-900">Expense Manager v2</h1>
      <p className={apiStatus === "error" ? "text-red-600" : "text-slate-600"}>{label}</p>
    </main>
  );
}

import { ApiRequestError } from "./apiClient";

// Maps our API's error codes to user-facing messages. The API's `message` is for developers.
const MESSAGES: Record<string, string> = {
  UNAUTHORIZED: "Tu sesión expiró. Volvé a iniciar sesión.",
  VALIDATION_ERROR: "Revisá los datos ingresados.",
  CATEGORY_NOT_FOUND: "La categoría ya no existe. Actualizá la página.",
  CATEGORY_NAME_TAKEN: "Ya tenés una categoría con ese nombre",
  CATEGORY_PROTECTED: "La categoría comodín no se puede eliminar",
  CATEGORY_HAS_EXPENSES: "La categoría tiene gastos o recurrentes. Elegí a dónde moverlos.",
  INVALID_MOVE_TARGET: "Elegí otra categoría destino",
  EXPENSE_NOT_FOUND: "El gasto ya no existe. Actualizá la página.",
  INVALID_CATEGORY: "La categoría elegida ya no existe. Elegí otra.",
  RECURRING_RULE_NOT_FOUND: "El gasto recurrente ya no existe. Actualizá la página.",
  RECURRING_DATE_NOT_PENDING: "Ese gasto ya no está pendiente. Actualizá la página.",
  RECURRING_ALREADY_RESOLVED: "Ese gasto ya se confirmó o descartó.",
  RECURRING_START_LOCKED: "El inicio de este recurrente ya no se puede cambiar.",
};

const FALLBACK_MESSAGE = "No se pudo completar la operación. Probá de nuevo.";

export function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return MESSAGES[error.code] ?? FALLBACK_MESSAGE;
  return FALLBACK_MESSAGE;
}

export function isApiError(error: unknown, code: string): error is ApiRequestError {
  return error instanceof ApiRequestError && error.code === code;
}

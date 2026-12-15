// Maps Better Auth error codes to user-facing messages.
const MESSAGES: Record<string, string> = {
  USER_ALREADY_EXISTS: "Ya existe una cuenta con ese email",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya existe una cuenta con ese email",
  INVALID_EMAIL_OR_PASSWORD: "Email o contraseña incorrectos",
  INVALID_EMAIL: "El email no es válido",
  PASSWORD_TOO_SHORT: "La contraseña es demasiado corta",
  PASSWORD_TOO_LONG: "La contraseña es demasiado larga",
  DEMO_UNAVAILABLE: "La demo no está disponible en este momento. Probá más tarde.",
};

type AuthError = { code?: string | undefined; status?: number | undefined };

export function authErrorMessage(error: AuthError): string {
  if (error.status === 429) return "Demasiados intentos. Esperá un momento y probá de nuevo.";
  return (
    (error.code && MESSAGES[error.code]) ?? "No se pudo completar la operación. Probá de nuevo."
  );
}

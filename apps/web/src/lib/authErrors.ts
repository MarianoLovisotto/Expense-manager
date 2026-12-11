// Traduce los códigos de error de Better Auth a mensajes para el usuario.
const MESSAGES: Record<string, string> = {
  USER_ALREADY_EXISTS: "Ya existe una cuenta con ese email",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya existe una cuenta con ese email",
  INVALID_EMAIL_OR_PASSWORD: "Email o contraseña incorrectos",
  INVALID_EMAIL: "El email no es válido",
  PASSWORD_TOO_SHORT: "La contraseña es demasiado corta",
  PASSWORD_TOO_LONG: "La contraseña es demasiado larga",
};

type AuthError = { code?: string | undefined; status?: number | undefined };

export function authErrorMessage(error: AuthError): string {
  if (error.status === 429) return "Demasiados intentos. Esperá un momento y probá de nuevo.";
  return (
    (error.code && MESSAGES[error.code]) ?? "No se pudo completar la operación. Probá de nuevo."
  );
}

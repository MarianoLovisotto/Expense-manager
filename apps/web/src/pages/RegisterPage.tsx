import { zodResolver } from "@hookform/resolvers/zod";
import { signUpSchema, type SignUpInput } from "@expense-manager/shared";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import { AuthLayout } from "../components/AuthLayout";
import { FormError } from "../components/FormError";
import { FormField } from "../components/FormField";
import { SubmitButton } from "../components/SubmitButton";
import { authClient } from "../lib/authClient";
import { authErrorMessage } from "../lib/authErrors";

export function RegisterPage() {
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({ resolver: zodResolver(signUpSchema) });

  const onSubmit = handleSubmit(async ({ name, email, password }) => {
    // Better Auth inicia la sesión automáticamente después del registro.
    const { error } = await authClient.signUp.email({ name, email, password });
    if (error) {
      setError("root", { message: authErrorMessage(error) });
      return;
    }
    navigate("/", { replace: true });
  });

  return (
    <AuthLayout
      title="Crear cuenta"
      footer={
        <>
          ¿Ya tenés cuenta?{" "}
          <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
            Iniciá sesión
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={errors.root?.message} />
        <FormField
          label="Nombre"
          autoComplete="name"
          error={errors.name?.message}
          {...register("name")}
        />
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <FormField
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <FormField
          label="Repetir contraseña"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />
        <SubmitButton isSubmitting={isSubmitting}>Crear cuenta</SubmitButton>
      </form>
    </AuthLayout>
  );
}

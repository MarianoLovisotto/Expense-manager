import { zodResolver } from "@hookform/resolvers/zod";
import { signInSchema, type SignInInput } from "@expense-manager/shared";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router";
import { AuthLayout } from "../components/AuthLayout";
import { DemoButton } from "../components/DemoButton";
import { FormError } from "../components/FormError";
import { FormField } from "../components/FormField";
import { SubmitButton } from "../components/SubmitButton";
import { authClient } from "../lib/authClient";
import { authErrorMessage } from "../lib/authErrors";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({ resolver: zodResolver(signInSchema) });

  const onSubmit = handleSubmit(async (values) => {
    const { error } = await authClient.signIn.email(values);
    if (error) {
      setError("root", { message: authErrorMessage(error) });
      return;
    }
    navigate(from, { replace: true });
  });

  return (
    <AuthLayout
      title="Iniciar sesión"
      footer={
        <>
          ¿No tenés cuenta?{" "}
          <Link to="/register" className="font-semibold text-emerald-700 hover:underline">
            Registrate
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={errors.root?.message} />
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
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <SubmitButton isSubmitting={isSubmitting}>Entrar</SubmitButton>
      </form>
      <div className="my-6 flex items-center gap-3 text-xs text-slate-500" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" />o<span className="h-px flex-1 bg-slate-200" />
      </div>
      <DemoButton />
    </AuthLayout>
  );
}

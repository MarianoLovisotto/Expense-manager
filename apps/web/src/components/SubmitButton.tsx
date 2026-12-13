type SubmitButtonProps = { isSubmitting: boolean; children: React.ReactNode };

export function SubmitButton({ isSubmitting, children }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={isSubmitting}
      className="mt-2 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isSubmitting ? "Enviando…" : children}
    </button>
  );
}

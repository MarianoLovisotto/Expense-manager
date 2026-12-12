import { useSearchParams } from "react-router";

/**
 * A page setting stored in the URL (?month=2026-03): it survives a reload and can be shared.
 * Invalid or missing values fall back to `fallback`. Updates use replace, so changing the
 * setting doesn't fill the browser history.
 */
export function useUrlParam(name: string, fallback: string, isValid: (value: string) => boolean) {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get(name);
  const value = raw !== null && isValid(raw) ? raw : fallback;

  const setValue = (next: string) =>
    setSearchParams(
      (params) => {
        if (next === fallback) params.delete(name);
        else params.set(name, next);
        return params;
      },
      { replace: true },
    );

  return [value, setValue] as const;
}

export const isYearMonth = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
export const isYear = (value: string) => /^\d{4}$/.test(value);

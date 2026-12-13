import { useSyncExternalStore } from "react";

/** Whether a CSS media query matches, updated when it changes (rotation, window resize). */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
  );
}

/** Phones: below Tailwind's `sm` breakpoint (40rem = 640px). */
export function useIsNarrowScreen() {
  return !useMediaQuery("(min-width: 40rem)");
}

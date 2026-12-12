import { QueryClient } from "@tanstack/react-query";
import { ApiRequestError } from "./apiClient";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data is considered fresh for 30 s: navigating between pages doesn't refetch it.
      // Mutations invalidate what they change, so fresh data shows up right after editing anyway.
      staleTime: 30_000,
      // 4xx errors (401, 404, validation) won't fix themselves on retry; network or 5xx errors might.
      retry: (failureCount, error) => {
        if (error instanceof ApiRequestError && error.status < 500) return false;
        return failureCount < 2;
      },
    },
  },
});

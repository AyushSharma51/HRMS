
import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000, // 2 minutes
      gcTime: 30 * 60 * 1000, // 30 minutes

      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },

    mutations: {
      retry: 0,
    },
  },
});

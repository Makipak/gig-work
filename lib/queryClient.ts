import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Karena banyak data di-refresh lewat Supabase Realtime invalidation
      // (bukan polling), staleTime agak longgar di sini cukup aman.
      staleTime: 1000 * 30, // 30 detik
      retry: 2,
    },
    mutations: {
      retry: 0, // mutation (apply, accept, dll) jangan auto-retry diam-diam
    },
  },
});

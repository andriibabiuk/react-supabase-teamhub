import { QueryClient } from '@tanstack/react-query'
import { isApiError } from '@/lib/api'

const MAX_RETRIES = 2

function shouldRetry(failureCount: number, error: unknown) {
  const isClientError = isApiError(error) && error.status >= 400 && error.status < 500
  return !isClientError && failureCount < MAX_RETRIES
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetry,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
})

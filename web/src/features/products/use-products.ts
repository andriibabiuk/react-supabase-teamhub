import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { productsApi } from '@/lib/api'
import { toLocalDayEnd, toLocalDayStart } from '@/lib/local-day'
import type { ProductListParams } from '@/types/api'
import { productQueryKeys } from '@/features/products/product-query-keys'

export const PRODUCTS_PAGE_SIZE = 10

export function useProducts(filters: ProductListParams, { enabled = true }: { enabled?: boolean } = {}) {
  const params: ProductListParams = {
    ...filters,
    createdFrom: filters.createdFrom && toLocalDayStart(filters.createdFrom),
    createdTo: filters.createdTo && toLocalDayEnd(filters.createdTo),
  }
  return useQuery({
    queryKey: productQueryKeys.list(params),
    queryFn: () => productsApi.list(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useLatestProduct(productId: string) {
  return useQuery({
    queryKey: productQueryKeys.detail(productId),
    queryFn: () => productsApi.get(productId),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnMount: 'always',
  })
}

export function countPages(total: number, pageSize: number) {
  return Math.max(1, Math.ceil(total / pageSize))
}

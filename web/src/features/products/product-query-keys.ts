import type { ProductListParams } from '@/types/api'

export const productQueryKeys = {
  all: ['products'] as const,
  lists: () => [...productQueryKeys.all, 'list'] as const,
  detail: (productId: string) => [...productQueryKeys.all, 'detail', productId] as const,
  list: (params: ProductListParams) => [...productQueryKeys.lists(), params] as const,
}

import { Constants } from '@/types/database.types'
import type { ProductStatus } from '@/types/api'

export const PRODUCT_STATUSES = Constants.public.Enums.product_status

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  deleted: 'Deleted',
}

export function isProductStatus(value: unknown): value is ProductStatus {
  return PRODUCT_STATUSES.includes(value as ProductStatus)
}

import { Constants } from '@/types/database.types'
import type { ProductStatus } from '@/types/api'

export type ProductAction = 'publish' | 'delete'

export const PRODUCT_STATUSES = Constants.public.Enums.product_status

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  deleted: 'Deleted',
}

export function isProductStatus(value: unknown): value is ProductStatus {
  return PRODUCT_STATUSES.includes(value as ProductStatus)
}

export function canEditProduct(status: ProductStatus) {
  return status === 'draft'
}

export function canPublishProduct(status: ProductStatus) {
  return status === 'draft'
}

export function canDeleteProduct(status: ProductStatus) {
  return status !== 'deleted'
}

export const PRODUCT_READ_ONLY_REASONS: Record<ProductStatus, string | undefined> = {
  draft: undefined,
  active: "Active products can't be edited.",
  deleted: "Deleted products can't be edited.",
}

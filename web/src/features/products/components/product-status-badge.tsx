import type { ProductStatus } from '@/types/api'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { PRODUCT_STATUS_LABELS } from '@/features/products/product-status'

const STATUS_STYLES: Record<ProductStatus, string> = {
  draft: 'border-border bg-muted text-muted-foreground',
  active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  deleted: 'bg-destructive/10 text-destructive line-through decoration-destructive/50',
}

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  return (
    <Badge variant="outline" data-status={status} className={cn('border-transparent', STATUS_STYLES[status])}>
      {PRODUCT_STATUS_LABELS[status]}
    </Badge>
  )
}

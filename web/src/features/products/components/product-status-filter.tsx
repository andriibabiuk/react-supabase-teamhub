import type { ProductStatus } from '@/types/api'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isProductStatus, PRODUCT_STATUS_LABELS, PRODUCT_STATUSES } from '@/features/products/product-status'

const ALL_STATUSES_VALUE = 'all'

type ProductStatusFilterProps = {
  status: ProductStatus | undefined
  onStatusChange: (status: ProductStatus | undefined) => void
}

export function ProductStatusFilter({ status, onStatusChange }: ProductStatusFilterProps) {
  const handleValueChange = (value: string) => onStatusChange(isProductStatus(value) ? value : undefined)

  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="product-status-filter" className="text-muted-foreground">
        Status
      </Label>
      <Select value={status ?? ALL_STATUSES_VALUE} onValueChange={handleValueChange}>
        <SelectTrigger id="product-status-filter" className="w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_STATUSES_VALUE}>All</SelectItem>
          {PRODUCT_STATUSES.map((productStatus) => (
            <SelectItem key={productStatus} value={productStatus}>
              {PRODUCT_STATUS_LABELS[productStatus]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

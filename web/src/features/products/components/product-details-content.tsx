import type { Product } from '@/types/api'
import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ProductStatusBadge } from '@/features/products/components/product-status-badge'
import { PRODUCT_READ_ONLY_REASONS } from '@/features/products/product-status'

type ProductDetailsContentProps = {
  product: Product
  className?: string
}

export function ProductDetailsContent({ product, className }: ProductDetailsContentProps) {
  return (
    <DialogContent className={className}>
      <DialogHeader className="pr-8">
        <DialogTitle className="leading-snug wrap-break-word">{product.title}</DialogTitle>
        <DialogDescription>{PRODUCT_READ_ONLY_REASONS[product.status]}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4">
        <div>
          <ProductStatusBadge status={product.status} />
        </div>
        {product.imageUrl && (
          <img
            src={product.imageUrl}
            alt="Product image"
            className="h-40 w-full rounded-lg border bg-muted object-contain"
          />
        )}
        {product.description ? (
          <p className="text-sm whitespace-pre-wrap wrap-break-word">{product.description}</p>
        ) : (
          <p className="text-sm text-muted-foreground italic">No description</p>
        )}
      </div>
      <DialogFooter showCloseButton />
    </DialogContent>
  )
}

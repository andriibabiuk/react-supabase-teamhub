import { Eye, MoreHorizontal, Pencil, Send, Trash2 } from 'lucide-react'
import type { Product } from '@/types/api'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { canDeleteProduct, canEditProduct, canPublishProduct } from '@/features/products/product-status'
import type { ProductAction } from '@/features/products/components/product-action-dialog'

type ProductRowActionsProps = {
  product: Product
  onOpen: (product: Product) => void
  onAction: (action: ProductAction, product: Product) => void
}

export function ProductRowActions({ product, onOpen, onAction }: ProductRowActionsProps) {
  const isEditable = canEditProduct(product.status)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${product.title}`}>
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onSelect={() => onOpen(product)}>
          {isEditable ? <Pencil aria-hidden="true" /> : <Eye aria-hidden="true" />}
          {isEditable ? 'Edit' : 'View details'}
        </DropdownMenuItem>
        {canPublishProduct(product.status) && (
          <DropdownMenuItem onSelect={() => onAction('publish', product)}>
            <Send aria-hidden="true" />
            Publish
          </DropdownMenuItem>
        )}
        {canDeleteProduct(product.status) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction('delete', product)}>
              <Trash2 aria-hidden="true" />
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

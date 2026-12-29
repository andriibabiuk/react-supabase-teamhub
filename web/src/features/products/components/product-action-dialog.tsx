import type { MouseEvent } from 'react'
import type { Product } from '@/types/api'
import { getErrorMessage } from '@/lib/errors'
import { FormError } from '@/components/form/form-error'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import type { ProductAction } from '@/features/products/product-status'
import { isProductChangedError, useDeleteProduct, usePublishProduct } from '@/features/products/use-product-mutations'

const ACTION_COPY: Record<
  ProductAction,
  {
    title: string
    description: string
    confirmLabel: string
    pendingLabel: string
    variant: 'default' | 'destructive'
  }
> = {
  publish: {
    title: 'Publish this product?',
    description: "It becomes active and visible as published. Active products can't be edited.",
    confirmLabel: 'Publish',
    pendingLabel: 'Publishing...',
    variant: 'default',
  },
  delete: {
    title: 'Delete this product?',
    description: 'It is hidden from the default list and permanently removed after 14 days.',
    confirmLabel: 'Delete',
    pendingLabel: 'Deleting...',
    variant: 'destructive',
  },
}

type ProductActionDialogProps = {
  open: boolean
  action: ProductAction
  product: Product
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus: () => void
}

export function ProductActionDialog({
  open,
  action,
  product,
  onOpenChange,
  onCloseAutoFocus,
}: ProductActionDialogProps) {
  const publishProduct = usePublishProduct()
  const deleteProduct = useDeleteProduct()
  const mutation = action === 'publish' ? publishProduct : deleteProduct
  const copy = ACTION_COPY[action]
  const isProductChanged = isProductChangedError(mutation.error)

  const handleConfirm = (event: MouseEvent) => {
    event.preventDefault()
    mutation.mutate(product, { onSuccess: () => onOpenChange(false) })
  }

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => !mutation.isPending && onOpenChange(nextOpen)}>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium wrap-break-word text-foreground">{product.title}</span>
            <br />
            {copy.description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FormError message={mutation.isError ? getErrorMessage(mutation.error) : undefined} />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>{isProductChanged ? 'Close' : 'Cancel'}</AlertDialogCancel>
          {!isProductChanged && (
            <AlertDialogAction variant={copy.variant} disabled={mutation.isPending} onClick={handleConfirm}>
              {mutation.isPending ? copy.pendingLabel : copy.confirmLabel}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

import type { ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Product } from '@/types/api'
import { getErrorMessage } from '@/lib/errors'
import { QueryErrorState } from '@/components/feedback/query-error-state'
import { FormError } from '@/components/form/form-error'
import { FormField } from '@/components/form/form-field'
import { FormTextareaField } from '@/components/form/form-textarea-field'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { ProductDetailsContent } from '@/features/products/components/product-details-content'
import { ProductImageField } from '@/features/products/components/product-image-field'
import { productFormSchema, type ProductFormValues } from '@/features/products/product-schemas'
import { canEditProduct } from '@/features/products/product-status'
import { isProductChangedError, useCreateProduct, useUpdateProduct } from '@/features/products/use-product-mutations'
import { useLatestProduct } from '@/features/products/use-products'

const FORM_ID = 'product-form'

type ProductDialogProps = {
  open: boolean
  product: Product | null
  onOpenChange: (open: boolean) => void
}

export function ProductDialog({ open, product, onOpenChange }: ProductDialogProps) {
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()
  const isPending = createProduct.isPending || updateProduct.isPending
  const handleSaved = () => onOpenChange(false)

  const blockWhilePending = (event: Event) => {
    if (isPending) event.preventDefault()
  }

  const renderContent = () => {
    if (!product) {
      return (
        <ProductForm
          product={null}
          isPending={isPending}
          errorMessage={createProduct.isError ? getErrorMessage(createProduct.error) : undefined}
          onSave={(values) => createProduct.mutate(values, { onSuccess: handleSaved })}
        />
      )
    }
    if (!canEditProduct(product.status)) return <ProductDetailsContent product={product} />
    return <EditProductContent productId={product.id} updateProduct={updateProduct} onSaved={handleSaved} />
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
        showCloseButton={!isPending}
        onEscapeKeyDown={blockWhilePending}
        onInteractOutside={blockWhilePending}
      >
        {renderContent()}
      </DialogContent>
    </Dialog>
  )
}

type EditProductContentProps = {
  productId: string
  updateProduct: ReturnType<typeof useUpdateProduct>
  onSaved: () => void
}

function EditProductContent({ productId, updateProduct, onSaved }: EditProductContentProps) {
  const productQuery = useLatestProduct(productId)
  const product = productQuery.data

  const loadLatest = async () => {
    const { isSuccess } = await productQuery.refetch()
    if (isSuccess) updateProduct.reset()
  }

  if (!product) {
    return (
      <>
        <ProductFormHeader isEditing />
        {productQuery.isError ? (
          <QueryErrorState
            title="Could not load the product"
            error={productQuery.error}
            isRetrying={productQuery.isFetching}
            onRetry={() => void productQuery.refetch()}
          />
        ) : (
          <ProductFormSkeleton />
        )}
      </>
    )
  }

  if (!canEditProduct(product.status)) return <ProductDetailsContent product={product} />

  return (
    <ProductForm
      key={productQuery.dataUpdatedAt}
      product={product}
      isPending={updateProduct.isPending}
      isReloading={productQuery.isFetching}
      errorMessage={updateProduct.isError ? getErrorMessage(updateProduct.error) : undefined}
      errorAction={
        isProductChangedError(updateProduct.error) && (
          <div className="grid justify-items-start gap-2">
            <p className="text-sm text-muted-foreground">
              Your changes are not saved. Loading the latest version replaces them, so copy anything you want to keep.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={productQuery.isFetching}
              onClick={() => void loadLatest()}
            >
              {productQuery.isFetching ? 'Loading...' : 'Load latest version'}
            </Button>
            <FormError message={productQuery.isError ? getErrorMessage(productQuery.error) : undefined} />
          </div>
        )
      }
      onSave={(values) => updateProduct.mutate({ product, values }, { onSuccess: onSaved })}
    />
  )
}

function ProductFormHeader({ isEditing }: { isEditing: boolean }) {
  return (
    <DialogHeader>
      <DialogTitle>{isEditing ? 'Edit product' : 'New product'}</DialogTitle>
      <DialogDescription>
        {isEditing ? 'Changes are saved to this draft.' : 'New products are saved as drafts. Publish them when ready.'}
      </DialogDescription>
    </DialogHeader>
  )
}

function ProductFormSkeleton() {
  return (
    <div role="status" className="grid gap-5">
      <span className="sr-only">Loading product</span>
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  )
}

type ProductFormProps = {
  product: Product | null
  isPending: boolean
  isReloading?: boolean
  errorMessage?: string
  errorAction?: ReactNode
  onSave: (values: ProductFormValues) => void
}

function ProductForm({ product, isPending, isReloading = false, errorMessage, errorAction, onSave }: ProductFormProps) {
  const isEditing = product !== null
  const isDisabled = isPending || isReloading

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      title: product?.title ?? '',
      description: product?.description ?? '',
      imageFile: null,
      keepCurrentImage: Boolean(product?.imagePath),
    },
  })
  const imageFile = useWatch({ control, name: 'imageFile' })
  const keepCurrentImage = useWatch({ control, name: 'keepCurrentImage' })

  const handleImageSelect = (file: File) => setValue('imageFile', file, { shouldValidate: true, shouldDirty: true })

  const handleImageRemove = () => {
    setValue('imageFile', null, { shouldValidate: true, shouldDirty: true })
    setValue('keepCurrentImage', false, { shouldDirty: true })
  }

  const submitLabel = isEditing ? 'Save changes' : 'Create product'
  const pendingLabel = isEditing ? 'Saving...' : 'Creating...'

  return (
    <>
      <ProductFormHeader isEditing={isEditing} />
      <form
        id={FORM_ID}
        onSubmit={handleSubmit(onSave)}
        noValidate
        aria-label={isEditing ? 'Edit product' : 'New product'}
        className="grid gap-5"
      >
        <fieldset disabled={isDisabled} className="grid gap-5">
          <FormField
            id="product-title"
            label="Title"
            type="text"
            autoComplete="off"
            autoFocus
            required
            error={errors.title?.message}
            {...register('title')}
          />
          <FormTextareaField
            id="product-description"
            label="Description"
            rows={4}
            className="max-h-48"
            error={errors.description?.message}
            {...register('description')}
          />
        </fieldset>
        <ProductImageField
          imageFile={imageFile}
          currentImageUrl={product?.imageUrl ?? null}
          hasCurrentImage={keepCurrentImage}
          error={errors.imageFile?.message}
          disabled={isDisabled}
          onSelect={handleImageSelect}
          onRemove={handleImageRemove}
        />
        <FormError message={errorMessage} />
        {errorAction}
      </form>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={isPending}>
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" form={FORM_ID} disabled={isDisabled}>
          {isPending ? pendingLabel : submitLabel}
        </Button>
      </DialogFooter>
    </>
  )
}

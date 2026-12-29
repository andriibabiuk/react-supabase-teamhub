import type { ReactNode } from 'react'
import type { Product } from '@/types/api'
import { cn } from '@/lib/utils'
import { formatDate, formatDateTime } from '@/lib/format'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ProductRowActions } from '@/features/products/components/product-row-actions'
import { ProductStatusBadge } from '@/features/products/components/product-status-badge'
import { ProductThumbnail } from '@/features/products/components/product-thumbnail'
import { getProductTitleButtonId } from '@/features/products/product-element-ids'
import type { ProductAction } from '@/features/products/product-status'

const DELETED_AUTHOR_LABEL = 'Deleted user'
const UNNAMED_AUTHOR_LABEL = 'Unnamed user'
const SKELETON_ROW_COUNT = 5

function getAuthorName(author: Product['author']) {
  if (!author) return DELETED_AUTHOR_LABEL
  return author.fullName?.trim() || UNNAMED_AUTHOR_LABEL
}

function ProductsTableFrame({ children, isUpdating = false }: { children: ReactNode; isUpdating?: boolean }) {
  return (
    <div
      className={cn('rounded-lg border transition-opacity', isUpdating && 'opacity-60')}
      aria-busy={isUpdating || undefined}
    >
      <Table className="min-w-172">
        <TableHeader>
          <TableRow>
            <TableHead className="w-16">
              <span className="sr-only">Image</span>
            </TableHead>
            <TableHead>Title</TableHead>
            <TableHead className="w-28">Status</TableHead>
            <TableHead className="w-44">Author</TableHead>
            <TableHead className="w-32">Created</TableHead>
            <TableHead className="w-12">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  )
}

type ProductsTableProps = {
  products: Product[]
  isUpdating: boolean
  onOpenProduct: (product: Product) => void
  onProductAction: (action: ProductAction, product: Product) => void
}

export function ProductsTable({ products, isUpdating, onOpenProduct, onProductAction }: ProductsTableProps) {
  return (
    <ProductsTableFrame isUpdating={isUpdating}>
      {products.map((product) => (
        <TableRow key={product.id} className="cursor-pointer" onClick={() => onOpenProduct(product)}>
          <TableCell>
            <ProductThumbnail imageUrl={product.imageUrl} />
          </TableCell>
          <TableCell className="max-w-0 font-medium" title={product.title}>
            <button
              id={getProductTitleButtonId(product.id)}
              type="button"
              className="block w-full truncate rounded-sm text-left outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              onClick={(event) => {
                event.stopPropagation()
                onOpenProduct(product)
              }}
            >
              {product.title}
            </button>
          </TableCell>
          <TableCell>
            <ProductStatusBadge status={product.status} />
          </TableCell>
          <TableCell className={cn('max-w-0 truncate', !product.author && 'text-muted-foreground italic')}>
            {getAuthorName(product.author)}
          </TableCell>
          <TableCell className="text-muted-foreground">
            <time dateTime={product.createdAt} title={formatDateTime(product.createdAt)}>
              {formatDate(product.createdAt)}
            </time>
          </TableCell>
          <TableCell className="text-right" onClick={(event) => event.stopPropagation()}>
            <ProductRowActions product={product} onOpen={onOpenProduct} onAction={onProductAction} />
          </TableCell>
        </TableRow>
      ))}
    </ProductsTableFrame>
  )
}

export function ProductsTableSkeleton() {
  return (
    <ProductsTableFrame>
      {Array.from({ length: SKELETON_ROW_COUNT }, (_, rowIndex) => (
        <TableRow key={rowIndex} data-skeleton-row>
          <TableCell>
            <Skeleton className="size-10 rounded-md" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-48" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-16 rounded-full" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-28" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-20" />
          </TableCell>
          <TableCell>
            <Skeleton className="ml-auto size-7 rounded-md" />
          </TableCell>
        </TableRow>
      ))}
    </ProductsTableFrame>
  )
}

import type { ReactNode } from 'react'
import type { Product } from '@/types/api'
import { cn } from '@/lib/utils'
import { formatDate, formatDateTime } from '@/lib/format'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ProductStatusBadge } from '@/features/products/components/product-status-badge'
import { ProductThumbnail } from '@/features/products/components/product-thumbnail'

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
      <Table className="min-w-[640px]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-16">
              <span className="sr-only">Image</span>
            </TableHead>
            <TableHead>Title</TableHead>
            <TableHead className="w-28">Status</TableHead>
            <TableHead className="w-44">Author</TableHead>
            <TableHead className="w-32">Created</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  )
}

export function ProductsTable({ products, isUpdating }: { products: Product[]; isUpdating: boolean }) {
  return (
    <ProductsTableFrame isUpdating={isUpdating}>
      {products.map((product) => (
        <TableRow key={product.id} data-product-id={product.id}>
          <TableCell>
            <ProductThumbnail imageUrl={product.imageUrl} />
          </TableCell>
          <TableCell className="max-w-0 truncate font-medium" title={product.title}>
            {product.title}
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
        </TableRow>
      ))}
    </ProductsTableFrame>
  )
}

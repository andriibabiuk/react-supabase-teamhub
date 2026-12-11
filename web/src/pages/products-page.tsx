import { useEffect } from 'react'
import { QueryErrorState } from '@/components/feedback/query-error-state'
import { ProductsEmptyState } from '@/features/products/components/products-empty-state'
import { ProductsPagination } from '@/features/products/components/products-pagination'
import { ProductStatusFilter } from '@/features/products/components/product-status-filter'
import { ProductsTable, ProductsTableSkeleton } from '@/features/products/components/products-table'
import { useProductListSearchParams } from '@/features/products/use-product-list-search-params'
import { countPages, PRODUCTS_PAGE_SIZE, useProducts } from '@/features/products/use-products'

function formatProductCount(total: number) {
  return `${total} ${total === 1 ? 'product' : 'products'}`
}

export function ProductsPage() {
  const { page, status, setPage, setStatus } = useProductListSearchParams()
  const productsQuery = useProducts({ page, pageSize: PRODUCTS_PAGE_SIZE, status })
  const productPage = productsQuery.data
  const pageCount = productPage ? countPages(productPage.total, PRODUCTS_PAGE_SIZE) : 1
  const isPageOutOfRange = Boolean(productPage && !productsQuery.isPlaceholderData && page > pageCount)

  useEffect(() => {
    if (isPageOutOfRange) setPage(pageCount, { replace: true })
  }, [isPageOutOfRange, pageCount, setPage])

  const renderContent = () => {
    if (productsQuery.isError) {
      return (
        <QueryErrorState
          title="Could not load products"
          error={productsQuery.error}
          isRetrying={productsQuery.isFetching}
          onRetry={() => void productsQuery.refetch()}
        />
      )
    }
    if (!productPage || isPageOutOfRange) return <ProductsTableSkeleton />
    if (productPage.total === 0) {
      return <ProductsEmptyState isFiltered={status !== undefined} onClearFilter={() => setStatus(undefined)} />
    }
    return (
      <>
        <ProductsTable products={productPage.items} isUpdating={productsQuery.isPlaceholderData} />
        <ProductsPagination page={page} pageCount={pageCount} onPageChange={setPage} />
      </>
    )
  }

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {productPage ? formatProductCount(productPage.total) : 'Loading products...'}
          </p>
        </div>
        <ProductStatusFilter status={status} onStatusChange={setStatus} />
      </div>
      {renderContent()}
    </section>
  )
}

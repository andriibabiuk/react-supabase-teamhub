import { useEffect } from 'react'
import { CalendarX2 } from 'lucide-react'
import { QueryErrorState } from '@/components/feedback/query-error-state'
import { ProductFiltersToolbar } from '@/features/products/components/product-filters-toolbar'
import { ProductsEmptyState } from '@/features/products/components/products-empty-state'
import { ProductsPagination } from '@/features/products/components/products-pagination'
import { ProductsTable, ProductsTableSkeleton } from '@/features/products/components/products-table'
import {
  hasActiveFilters,
  isDateRangeInvalid,
  useProductListSearchParams,
} from '@/features/products/use-product-list-search-params'
import { countPages, PRODUCTS_PAGE_SIZE, useProducts } from '@/features/products/use-products'
import { useMyTeam } from '@/features/teams/use-my-team'

function formatProductCount(total: number) {
  return `${total} ${total === 1 ? 'product' : 'products'}`
}

function InvalidDateRangeNotice() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
      <CalendarX2 className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="font-medium">Fix the date range to see products</p>
    </div>
  )
}

export function ProductsPage() {
  const { page, filters, setPage, setFilters, clearFilters } = useProductListSearchParams()
  const isRangeInvalid = isDateRangeInvalid(filters)
  const isFiltered = hasActiveFilters(filters)
  const productsQuery = useProducts({ page, pageSize: PRODUCTS_PAGE_SIZE, ...filters }, { enabled: !isRangeInvalid })
  const productPage = productsQuery.data
  const pageCount = productPage ? countPages(productPage.total, PRODUCTS_PAGE_SIZE) : 1
  const isPageOutOfRange = Boolean(productPage && !productsQuery.isPlaceholderData && page > pageCount)

  useEffect(() => {
    if (isPageOutOfRange) setPage(pageCount, { replace: true })
  }, [isPageOutOfRange, pageCount, setPage])

  const { data: team } = useMyTeam()
  const isUnknownAuthor = Boolean(
    filters.createdBy && team && !team.members.some((member) => member.id === filters.createdBy),
  )

  useEffect(() => {
    if (isUnknownAuthor) setFilters({ createdBy: undefined }, { replace: true })
  }, [isUnknownAuthor, setFilters])

  const renderContent = () => {
    if (isRangeInvalid) return <InvalidDateRangeNotice />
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
    if (productPage.total === 0) return <ProductsEmptyState isFiltered={isFiltered} onClearFilters={clearFilters} />
    return (
      <>
        <ProductsTable products={productPage.items} isUpdating={productsQuery.isPlaceholderData} />
        <ProductsPagination page={page} pageCount={pageCount} onPageChange={setPage} />
      </>
    )
  }

  const renderProductCount = () => {
    if (isRangeInvalid) return 'Invalid date range'
    return productPage ? formatProductCount(productPage.total) : 'Loading products...'
  }

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {renderProductCount()}
        </p>
      </div>
      <ProductFiltersToolbar filters={filters} onFiltersChange={setFilters} onClearFilters={clearFilters} />
      {renderContent()}
    </section>
  )
}

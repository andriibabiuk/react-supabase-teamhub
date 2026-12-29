import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/use-auth'
import { ProductAuthorFilter } from '@/features/products/components/product-author-filter'
import { ProductDateRangeFilter } from '@/features/products/components/product-date-range-filter'
import { ProductSearchInput } from '@/features/products/components/product-search-input'
import { ProductStatusFilter } from '@/features/products/components/product-status-filter'
import {
  hasActiveFilters,
  isDateRangeInvalid,
  type NavigationOptions,
  type ProductListFilters,
} from '@/features/products/use-product-list-search-params'
import { useMyTeam } from '@/features/teams/use-my-team'

type ProductFiltersToolbarProps = {
  filters: ProductListFilters
  onFiltersChange: (changedFilters: ProductListFilters, options?: NavigationOptions) => void
  onClearFilters: () => void
}

export function ProductFiltersToolbar({ filters, onFiltersChange, onClearFilters }: ProductFiltersToolbarProps) {
  const { user } = useAuth()
  const { data: team } = useMyTeam()

  return (
    <div role="search" aria-label="Product filters" className="flex flex-wrap items-start gap-3">
      <ProductSearchInput search={filters.search} onSearchChange={(search) => onFiltersChange({ search })} />
      <ProductStatusFilter status={filters.status} onStatusChange={(status) => onFiltersChange({ status })} />
      <ProductAuthorFilter
        authorId={filters.createdBy}
        members={team?.members ?? []}
        currentUserId={user?.id}
        onAuthorChange={(createdBy) => onFiltersChange({ createdBy })}
      />
      <ProductDateRangeFilter
        createdFrom={filters.createdFrom}
        createdTo={filters.createdTo}
        isRangeInvalid={isDateRangeInvalid(filters)}
        onDateRangeChange={(dateRange) => onFiltersChange(dateRange, { flushSync: true })}
      />
      {hasActiveFilters(filters) && (
        <Button variant="ghost" onClick={onClearFilters} className="w-full sm:mt-[1.375rem] sm:w-auto">
          <X aria-hidden="true" />
          Clear filters
        </Button>
      )}
    </div>
  )
}

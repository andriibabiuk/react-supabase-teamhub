import { PackageOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'

type ProductsEmptyStateProps = {
  isFiltered: boolean
  onClearFilters: () => void
}

export function ProductsEmptyState({ isFiltered, onClearFilters }: ProductsEmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
      <PackageOpen className="size-8 text-muted-foreground" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-medium">{isFiltered ? 'No products match the filters' : 'No products yet'}</p>
        <p className="text-sm text-muted-foreground">
          {isFiltered ? 'Try different filters or show all products.' : 'Products your team adds will appear here.'}
        </p>
      </div>
      {isFiltered && (
        <Button variant="outline" size="sm" onClick={onClearFilters}>
          Show all products
        </Button>
      )}
    </div>
  )
}

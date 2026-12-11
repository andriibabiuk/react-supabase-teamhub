import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

type ProductsPaginationProps = {
  page: number
  pageCount: number
  onPageChange: (page: number) => void
}

export function ProductsPagination({ page, pageCount, onPageChange }: ProductsPaginationProps) {
  return (
    <nav aria-label="Products pagination" className="flex items-center justify-end gap-2">
      <Button variant="outline" size="sm" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
        <ChevronLeft aria-hidden="true" />
        Prev
      </Button>
      <span className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        Page {page} of {pageCount}
      </span>
      <Button variant="outline" size="sm" onClick={() => onPageChange(page + 1)} disabled={page >= pageCount}>
        Next
        <ChevronRight aria-hidden="true" />
      </Button>
    </nav>
  )
}

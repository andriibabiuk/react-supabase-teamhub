import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MAX_SEARCH_LENGTH, normalizeSearch } from '@/features/products/use-product-list-search-params'

const SEARCH_DEBOUNCE_MS = 300

type ProductSearchInputProps = {
  search: string | undefined
  onSearchChange: (search: string | undefined) => void
}

export function ProductSearchInput({ search, onSearchChange }: ProductSearchInputProps) {
  const [draft, setDraft] = useState(search ?? '')
  const [appliedSearch, setAppliedSearch] = useState(search)
  const debounceTimerRef = useRef<number | undefined>(undefined)

  if (search !== appliedSearch) {
    setAppliedSearch(search)
    if (normalizeSearch(draft) !== search) setDraft(search ?? '')
  }

  useEffect(() => () => window.clearTimeout(debounceTimerRef.current), [])

  const applySearch = (value: string) => {
    window.clearTimeout(debounceTimerRef.current)
    const normalizedSearch = normalizeSearch(value)
    if (normalizedSearch !== search) onSearchChange(normalizedSearch)
  }

  const handleChange = (value: string) => {
    setDraft(value)
    window.clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = window.setTimeout(() => applySearch(value), SEARCH_DEBOUNCE_MS)
  }

  const handleClear = () => {
    setDraft('')
    applySearch('')
  }

  return (
    <div className="grid w-full gap-1.5 sm:w-64">
      <Label htmlFor="product-search">Search</Label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id="product-search"
          type="search"
          placeholder="Title or description"
          autoComplete="off"
          maxLength={MAX_SEARCH_LENGTH}
          value={draft}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              handleClear()
            }
          }}
          className="pr-9 pl-8 [&::-webkit-search-cancel-button]:hidden"
        />
        {draft && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute top-1/2 right-1 size-7 -translate-y-1/2"
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  )
}

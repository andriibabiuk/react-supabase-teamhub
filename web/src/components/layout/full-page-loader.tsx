import { LoaderCircle } from 'lucide-react'

export function FullPageLoader() {
  return (
    <div role="status" aria-live="polite" className="flex flex-1 items-center justify-center py-24">
      <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
      <span className="sr-only">Loading</span>
    </div>
  )
}

import { Link } from 'react-router'
import { DEFAULT_SIGNED_IN_PATH } from '@/lib/paths'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <div className="space-y-4">
      <section className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="text-muted-foreground">The page you are looking for does not exist.</p>
      </section>
      <Button asChild variant="outline">
        <Link to={DEFAULT_SIGNED_IN_PATH}>Go to products</Link>
      </Button>
    </div>
  )
}

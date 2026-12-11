import { Link } from 'react-router'
import { DEFAULT_SIGNED_IN_PATH } from '@/lib/paths'
import { Button } from '@/components/ui/button'
import { PagePlaceholder } from '@/components/layout/page-placeholder'

export function NotFoundPage() {
  return (
    <div className="space-y-4">
      <PagePlaceholder title="Page not found" description="The page you are looking for does not exist." />
      <Button asChild variant="outline">
        <Link to={DEFAULT_SIGNED_IN_PATH}>Go to products</Link>
      </Button>
    </div>
  )
}

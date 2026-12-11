import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { PagePlaceholder } from '@/components/layout/page-placeholder'

export function NotFoundPage() {
  return (
    <div className="space-y-4">
      <PagePlaceholder title="Page not found" description="The page you are looking for does not exist." />
      <Button asChild variant="outline">
        <Link to="/products">Go to products</Link>
      </Button>
    </div>
  )
}

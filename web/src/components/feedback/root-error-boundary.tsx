import { useEffect, useState } from 'react'
import { Link, useRouteError } from 'react-router'
import { canReloadAutomatically, isChunkLoadError, reloadAutomatically } from '@/lib/chunk-load-error'
import { paths } from '@/lib/paths'
import { FullPageLoader } from '@/components/layout/full-page-loader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type ErrorPageProps = {
  title: string
  description: string
  showHomeLink?: boolean
}

function ErrorPage({ title, description, showHomeLink = false }: ErrorPageProps) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-8 text-foreground">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="font-medium text-lg tracking-normal">{title}</CardTitle>
          <CardDescription role="alert">{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button className="w-full" onClick={() => window.location.reload()}>
            Reload
          </Button>
          {showHomeLink && (
            <Button asChild variant="outline" className="w-full">
              <Link to={paths.home}>Go to home page</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </main>
  )
}

function ChunkLoadErrorPage() {
  const [isReloading] = useState(canReloadAutomatically)

  useEffect(() => {
    if (isReloading) reloadAutomatically()
  }, [isReloading])

  if (isReloading) return <FullPageLoader />

  return (
    <ErrorPage
      title="A new version is available"
      description="This page could not be loaded, most likely because the app was updated. Check your connection and reload to get the latest version."
    />
  )
}

export function RootErrorBoundary() {
  const error = useRouteError()

  if (isChunkLoadError(error)) return <ChunkLoadErrorPage />

  return (
    <ErrorPage
      title="Something went wrong"
      description="An unexpected error occurred. Reload the page or go back to the home page."
      showHomeLink
    />
  )
}

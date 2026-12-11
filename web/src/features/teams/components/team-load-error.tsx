import { getErrorMessage } from '@/lib/errors'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type TeamLoadErrorProps = {
  error: unknown
  isRetrying: boolean
  onRetry: () => void
}

export function TeamLoadError({ error, isRetrying, onRetry }: TeamLoadErrorProps) {
  return (
    <div className="mx-auto w-full max-w-sm pt-8">
      <Card>
        <CardHeader>
          <CardTitle className="font-medium text-lg tracking-normal">Could not load your team</CardTitle>
          <CardDescription role="alert">{getErrorMessage(error)}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button className="w-full" onClick={onRetry} disabled={isRetrying}>
            {isRetrying ? 'Retrying...' : 'Try again'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

import { getErrorMessage } from '@/lib/errors'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type QueryErrorStateProps = {
  title: string
  error: unknown
  isRetrying: boolean
  onRetry: () => void
}

export function QueryErrorState({ title, error, isRetrying, onRetry }: QueryErrorStateProps) {
  return (
    <Card className="mx-auto w-full max-w-sm">
      <CardHeader>
        <CardTitle className="font-medium text-lg tracking-normal">{title}</CardTitle>
        <CardDescription role="alert">{getErrorMessage(error)}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button className="w-full" onClick={onRetry} disabled={isRetrying}>
          {isRetrying ? 'Retrying...' : 'Try again'}
        </Button>
      </CardContent>
    </Card>
  )
}

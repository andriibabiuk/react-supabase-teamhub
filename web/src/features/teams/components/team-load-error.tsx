import { QueryErrorState } from '@/components/feedback/query-error-state'

type TeamLoadErrorProps = {
  error: unknown
  isRetrying: boolean
  onRetry: () => void
}

export function TeamLoadError(props: TeamLoadErrorProps) {
  return (
    <div className="pt-8">
      <QueryErrorState title="Could not load your team" {...props} />
    </div>
  )
}

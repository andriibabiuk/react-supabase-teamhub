import { Navigate, Outlet } from 'react-router'
import { DEFAULT_SIGNED_IN_PATH, paths } from '@/lib/paths'
import { FullPageLoader } from '@/components/layout/full-page-loader'
import { TeamLoadError } from '@/features/teams/components/team-load-error'
import { useMyTeam } from '@/features/teams/use-my-team'

type TeamRequirement = 'has-team' | 'no-team'

function TeamRouteGuard({ requirement }: { requirement: TeamRequirement }) {
  const { data: team, isPending, isError, error, refetch, isFetching } = useMyTeam()

  if (isPending) return <FullPageLoader />

  if (isError) return <TeamLoadError error={error} isRetrying={isFetching} onRetry={() => void refetch()} />

  const hasTeam = team !== null
  if (requirement === 'has-team' && !hasTeam) return <Navigate to={paths.onboarding} replace />
  if (requirement === 'no-team' && hasTeam) return <Navigate to={DEFAULT_SIGNED_IN_PATH} replace />

  return <Outlet />
}

export function TeamRequiredRoute() {
  return <TeamRouteGuard requirement="has-team" />
}

export function NoTeamOnlyRoute() {
  return <TeamRouteGuard requirement="no-team" />
}

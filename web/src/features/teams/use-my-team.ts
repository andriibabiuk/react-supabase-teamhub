import { useQuery } from '@tanstack/react-query'
import { isApiError, teamsApi } from '@/lib/api'
import type { TeamWithMembers } from '@/types/api'
import { useAuth } from '@/features/auth/use-auth'
import { teamQueryKeys } from '@/features/teams/team-query-keys'

const NO_TEAM_ERROR_CODE = 'NO_TEAM'

async function fetchMyTeamOrNull(): Promise<TeamWithMembers | null> {
  try {
    return await teamsApi.getMine()
  } catch (error) {
    if (isApiError(error) && error.code === NO_TEAM_ERROR_CODE) return null
    throw error
  }
}

export function useMyTeam() {
  const { user } = useAuth()
  const userId = user?.id
  return useQuery({
    queryKey: teamQueryKeys.mine(userId),
    queryFn: fetchMyTeamOrNull,
    enabled: Boolean(userId),
  })
}

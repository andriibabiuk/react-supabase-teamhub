import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { teamsApi } from '@/lib/api'
import { DEFAULT_SIGNED_IN_PATH } from '@/lib/paths'
import { useAuth } from '@/features/auth/use-auth'
import { teamQueryKeys } from '@/features/teams/team-query-keys'

function useEnterTeamAfterSuccess() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { user } = useAuth()

  return async () => {
    await queryClient.invalidateQueries({ queryKey: teamQueryKeys.mine(user?.id) })
    await navigate(DEFAULT_SIGNED_IN_PATH, { replace: true })
  }
}

export function useCreateTeam() {
  const enterTeam = useEnterTeamAfterSuccess()
  return useMutation({ mutationFn: teamsApi.create, onSuccess: enterTeam })
}

export function useJoinTeam() {
  const enterTeam = useEnterTeamAfterSuccess()
  return useMutation({ mutationFn: teamsApi.join, onSuccess: enterTeam })
}

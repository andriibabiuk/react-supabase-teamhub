import { useContext } from 'react'
import { TeamPresenceContext } from '@/features/teams/team-presence-context'

export function useOnlineMembers() {
  const onlineUserIds = useContext(TeamPresenceContext)
  if (!onlineUserIds) throw new Error('useOnlineMembers must be used inside <TeamPresenceProvider>')
  return onlineUserIds
}

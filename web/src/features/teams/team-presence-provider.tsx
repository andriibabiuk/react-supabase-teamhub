import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { REALTIME_SUBSCRIBE_STATES } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/use-auth'
import { TeamPresenceContext } from '@/features/teams/team-presence-context'
import { teamQueryKeys } from '@/features/teams/team-query-keys'
import { useMyTeam } from '@/features/teams/use-my-team'

type MemberPresence = {
  userId: string
  fullName: string | null
  onlineAt: string
}

type OnlineState = {
  teamId: string
  userIds: ReadonlySet<string>
}

const NO_ONLINE_USERS: ReadonlySet<string> = new Set()

const getPresenceChannelName = (teamId: string) => `team:${teamId}:presence`

export function TeamPresenceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { data: team } = useMyTeam()
  const queryClient = useQueryClient()
  const [onlineState, setOnlineState] = useState<OnlineState | null>(null)
  const refetchedForUserIdsRef = useRef(new Set<string>())

  const userId = user?.id
  const teamId = team?.id
  const fullName = team?.members.find((member) => member.id === userId)?.fullName ?? null
  const fullNameRef = useRef(fullName)
  const onlineUserIds = onlineState && onlineState.teamId === teamId ? onlineState.userIds : NO_ONLINE_USERS

  useEffect(() => {
    fullNameRef.current = fullName
  }, [fullName])

  useEffect(() => {
    if (!teamId || !userId) return

    let isActive = true
    const channel = supabase.channel(getPresenceChannelName(teamId), {
      config: { private: true, presence: { key: userId } },
    })
    const showEveryoneOffline = () => setOnlineState({ teamId, userIds: NO_ONLINE_USERS })
    const trackSelf = () =>
      channel.track({ userId, fullName: fullNameRef.current, onlineAt: new Date().toISOString() } satisfies MemberPresence)

    channel.on('presence', { event: 'sync' }, () => {
      const presences = Object.values(channel.presenceState<MemberPresence>()).flat()
      setOnlineState({ teamId, userIds: new Set(presences.map((presence) => presence.userId)) })
    })

    const subscribe = async () => {
      await supabase.realtime.setAuth().catch(() => undefined)
      if (!isActive) return
      channel.subscribe((status) => {
        if (!isActive) return
        if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) void trackSelf().catch(() => undefined)
        else showEveryoneOffline()
      })
    }
    void subscribe()

    const handlePageHide = () => void channel.untrack().catch(() => undefined)
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void trackSelf().catch(() => undefined)
    }
    window.addEventListener('pagehide', handlePageHide)
    window.addEventListener('pageshow', handlePageShow)

    return () => {
      isActive = false
      window.removeEventListener('pagehide', handlePageHide)
      window.removeEventListener('pageshow', handlePageShow)
      void channel.untrack().catch(() => undefined)
      void supabase.removeChannel(channel)
    }
  }, [teamId, userId])

  useEffect(() => {
    if (!team || !userId) return
    const memberIds = new Set(team.members.map((member) => member.id))
    const refetchedForUserIds = refetchedForUserIdsRef.current
    const unknownUserIds = [...onlineUserIds].filter((id) => !memberIds.has(id) && !refetchedForUserIds.has(id))
    if (unknownUserIds.length === 0) return
    unknownUserIds.forEach((id) => refetchedForUserIds.add(id))
    void queryClient.invalidateQueries({ queryKey: teamQueryKeys.mine(userId) })
  }, [onlineUserIds, team, userId, queryClient])

  return <TeamPresenceContext.Provider value={onlineUserIds}>{children}</TeamPresenceContext.Provider>
}

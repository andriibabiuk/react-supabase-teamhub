import { ChevronDown } from 'lucide-react'
import type { TeamMember } from '@/types/api'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { useAuth } from '@/features/auth/use-auth'
import { InviteCodeCopy } from '@/features/teams/components/invite-code-copy'
import { TeamMemberRow } from '@/features/teams/components/team-member-row'
import { getMemberDisplayName } from '@/features/teams/member-display'
import { useMyTeam } from '@/features/teams/use-my-team'
import { useOnlineMembers } from '@/features/teams/use-online-members'

function sortByPresenceThenName(members: TeamMember[], onlineUserIds: ReadonlySet<string>) {
  return [...members].sort(
    (a, b) =>
      Number(onlineUserIds.has(b.id)) - Number(onlineUserIds.has(a.id)) ||
      getMemberDisplayName(a.fullName).localeCompare(getMemberDisplayName(b.fullName)),
  )
}

export function TeamMenu() {
  const { user } = useAuth()
  const { data: team } = useMyTeam()
  const onlineUserIds = useOnlineMembers()

  if (!user || !team) return null

  const members = sortByPresenceThenName(team.members, onlineUserIds)
  const onlineCount = members.filter((member) => onlineUserIds.has(member.id)).length

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="min-w-0" aria-label={`Team ${team.name}, ${onlineCount} online`}>
          <span className="truncate">{team.name}</span>
          <span className="flex shrink-0 items-center gap-1 text-xs font-normal text-muted-foreground" data-online-count={onlineCount}>
            <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />
            {onlineCount}
            <span className="hidden sm:inline">online</span>
          </span>
          <ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={16} className="w-[min(20rem,calc(100vw-2rem))] gap-4 p-4">
        <PopoverHeader>
          <PopoverTitle className="truncate">{team.name}</PopoverTitle>
        </PopoverHeader>
        <InviteCodeCopy inviteCode={team.inviteCode} />
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">
            Members ({team.members.length}, {onlineCount} online)
          </p>
          <ul aria-label="Team members" className="max-h-64 overflow-y-auto">
            {members.map((member) => (
              <TeamMemberRow
                key={member.id}
                member={member}
                isCurrentUser={member.id === user.id}
                isOnline={onlineUserIds.has(member.id)}
              />
            ))}
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  )
}

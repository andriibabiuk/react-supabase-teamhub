import type { TeamMember } from '@/types/api'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { getMemberDisplayName, getMemberInitials } from '@/features/teams/member-display'

type TeamMemberRowProps = {
  member: TeamMember
  isCurrentUser: boolean
}

export function TeamMemberRow({ member, isCurrentUser }: TeamMemberRowProps) {
  return (
    <li className="flex min-w-0 items-center gap-2 py-1">
      <Avatar size="sm" aria-hidden="true">
        <AvatarFallback>{getMemberInitials(member.fullName)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 truncate">{getMemberDisplayName(member.fullName)}</span>
      {isCurrentUser && <span className="shrink-0 text-muted-foreground">(you)</span>}
    </li>
  )
}

import type { TeamMember } from '@/types/api'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { getMemberDisplayName, getMemberInitials } from '@/features/teams/member-display'

type TeamMemberRowProps = {
  member: TeamMember
  isCurrentUser: boolean
  isOnline: boolean
}

export function TeamMemberRow({ member, isCurrentUser, isOnline }: TeamMemberRowProps) {
  return (
    <li className="flex min-w-0 items-center gap-2 py-1">
      <Avatar size="sm" aria-hidden="true">
        {member.avatarUrl && <AvatarImage src={member.avatarUrl} alt="" referrerPolicy="no-referrer" />}
        <AvatarFallback>{getMemberInitials(member.fullName)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 truncate">{getMemberDisplayName(member.fullName)}</span>
      {isCurrentUser && <span className="shrink-0 text-muted-foreground">(you)</span>}
      <span className="ml-auto flex shrink-0 items-center gap-1.5 pl-2 text-xs text-muted-foreground">
        <span
          aria-hidden="true"
          className={cn('size-2 rounded-full', isOnline ? 'bg-emerald-500' : 'bg-muted-foreground/40')}
        />
        {isOnline ? 'Online' : 'Offline'}
      </span>
    </li>
  )
}

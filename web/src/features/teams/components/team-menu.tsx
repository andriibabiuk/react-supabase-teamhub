import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { useAuth } from '@/features/auth/use-auth'
import { InviteCodeCopy } from '@/features/teams/components/invite-code-copy'
import { TeamMemberRow } from '@/features/teams/components/team-member-row'
import { useMyTeam } from '@/features/teams/use-my-team'

export function TeamMenu() {
  const { user } = useAuth()
  const { data: team } = useMyTeam()

  if (!user || !team) return null

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="min-w-0" aria-label={`Team ${team.name}`}>
          <span className="truncate">{team.name}</span>
          <ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={16} className="w-[min(20rem,calc(100vw-2rem))] gap-4 p-4">
        <PopoverHeader>
          <PopoverTitle className="truncate">{team.name}</PopoverTitle>
        </PopoverHeader>
        <InviteCodeCopy inviteCode={team.inviteCode} />
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Members ({team.members.length})</p>
          <ul aria-label="Team members" className="max-h-64 overflow-y-auto">
            {team.members.map((member) => (
              <TeamMemberRow key={member.id} member={member} isCurrentUser={member.id === user.id} />
            ))}
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  )
}

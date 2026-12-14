import type { TeamMember } from '@/types/api'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getMemberDisplayName } from '@/features/teams/member-display'

const ANY_AUTHOR_VALUE = 'anyone'

type ProductAuthorFilterProps = {
  authorId: string | undefined
  members: TeamMember[]
  currentUserId: string | undefined
  onAuthorChange: (authorId: string | undefined) => void
}

export function ProductAuthorFilter({ authorId, members, currentUserId, onAuthorChange }: ProductAuthorFilterProps) {
  const handleValueChange = (value: string) => onAuthorChange(value === ANY_AUTHOR_VALUE ? undefined : value)

  return (
    <div className="grid w-full gap-1.5 sm:w-48">
      <Label htmlFor="product-author-filter">Author</Label>
      <Select value={authorId ?? ANY_AUTHOR_VALUE} onValueChange={handleValueChange}>
        <SelectTrigger id="product-author-filter" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY_AUTHOR_VALUE}>Anyone</SelectItem>
          {members.map((member) => (
            <SelectItem key={member.id} value={member.id}>
              {getMemberDisplayName(member.fullName)}
              {member.id === currentUserId && <span className="text-muted-foreground"> (you)</span>}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { getErrorMessage } from '@/lib/errors'
import { FormError } from '@/components/form/form-error'
import { FormField } from '@/components/form/form-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { joinTeamSchema, MAX_INVITE_CODE_LENGTH, type JoinTeamValues } from '@/features/teams/team-schemas'
import { useJoinTeam } from '@/features/teams/use-team-membership-mutations'

export function JoinTeamForm() {
  const joinTeam = useJoinTeam()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<JoinTeamValues>({
    resolver: zodResolver(joinTeamSchema),
    defaultValues: { inviteCode: '' },
  })

  const handleJoinTeam = (values: JoinTeamValues) => joinTeam.mutate(values)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-medium text-lg tracking-normal">Join a team</CardTitle>
        <CardDescription>Enter the invite code a teammate shared with you.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(handleJoinTeam)} noValidate aria-label="Join a team">
          <div className="flex flex-col gap-6">
            <FormField
              id="invite-code"
              label="Invite code"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={MAX_INVITE_CODE_LENGTH}
              required
              error={errors.inviteCode?.message}
              {...register('inviteCode')}
            />
            <FormError message={joinTeam.isError ? getErrorMessage(joinTeam.error) : undefined} />
            <Button type="submit" className="w-full" disabled={joinTeam.isPending}>
              {joinTeam.isPending ? 'Joining team...' : 'Join team'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

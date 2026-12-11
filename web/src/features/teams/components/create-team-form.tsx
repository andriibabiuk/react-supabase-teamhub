import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { getErrorMessage } from '@/lib/errors'
import { FormError } from '@/components/form/form-error'
import { FormField } from '@/components/form/form-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { createTeamSchema, type CreateTeamValues } from '@/features/teams/team-schemas'
import { useCreateTeam } from '@/features/teams/use-team-membership-mutations'

export function CreateTeamForm() {
  const createTeam = useCreateTeam()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateTeamValues>({
    resolver: zodResolver(createTeamSchema),
    defaultValues: { name: '' },
  })

  const handleCreateTeam = (values: CreateTeamValues) => createTeam.mutate(values)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-medium text-lg tracking-normal">Create a team</CardTitle>
        <CardDescription>Start a new team and invite others with its code.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(handleCreateTeam)} noValidate aria-label="Create a team">
          <div className="flex flex-col gap-6">
            <FormField
              id="team-name"
              label="Team name"
              type="text"
              autoComplete="organization"
              required
              error={errors.name?.message}
              {...register('name')}
            />
            <FormError message={createTeam.isError ? getErrorMessage(createTeam.error) : undefined} />
            <Button type="submit" className="w-full" disabled={createTeam.isPending}>
              {createTeam.isPending ? 'Creating team...' : 'Create team'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

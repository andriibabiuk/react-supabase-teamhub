import { CreateTeamForm } from '@/features/teams/components/create-team-form'
import { JoinTeamForm } from '@/features/teams/components/join-team-form'

export function OnboardingPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 pt-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Get started</h1>
        <p className="text-sm text-muted-foreground">Create a new team or join one with an invite code.</p>
      </div>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <CreateTeamForm />
        <JoinTeamForm />
      </div>
    </div>
  )
}

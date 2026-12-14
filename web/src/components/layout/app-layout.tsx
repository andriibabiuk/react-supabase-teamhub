import { Link, Outlet } from 'react-router'
import { paths } from '@/lib/paths'
import { UserMenu } from '@/components/layout/user-menu'
import { PasswordRecoveryRedirect } from '@/features/auth/password-recovery-redirect'
import { TeamMenu } from '@/features/teams/components/team-menu'
import { TeamPresenceProvider } from '@/features/teams/team-presence-provider'

const APP_NAME = 'TeamHub'

export function AppLayout() {
  return (
    <TeamPresenceProvider>
      <div className="flex min-h-svh flex-col bg-background text-foreground">
        <PasswordRecoveryRedirect />
        <header className="border-b">
          <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-4 sm:gap-4">
            <div className="flex min-w-0 items-center gap-1">
              <Link to={paths.home} className="shrink-0 text-lg font-semibold tracking-tight">
                {APP_NAME}
              </Link>
              <TeamMenu />
            </div>
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8">
          <Outlet />
        </main>
      </div>
    </TeamPresenceProvider>
  )
}

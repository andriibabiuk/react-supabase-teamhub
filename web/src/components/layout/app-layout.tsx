import { Link, Outlet } from 'react-router'
import { UserMenu } from '@/components/layout/user-menu'
import { PasswordRecoveryRedirect } from '@/features/auth/password-recovery-redirect'

const APP_NAME = 'TeamHub'

export function AppLayout() {
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <PasswordRecoveryRedirect />
      <header className="border-b">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4">
          <Link to="/" className="text-lg font-semibold tracking-tight">
            {APP_NAME}
          </Link>
          <UserMenu />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}

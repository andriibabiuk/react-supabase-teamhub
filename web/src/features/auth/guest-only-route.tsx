import { Navigate, Outlet, useLocation } from 'react-router'
import { FullPageLoader } from '@/components/layout/full-page-loader'
import { useAuth } from '@/features/auth/use-auth'
import { useNextPath } from '@/features/auth/auth-paths'
import { withAuthRedirectError } from '@/features/auth/auth-redirect-error'

export function GuestOnlyRoute() {
  const { session, isLoading } = useAuth()
  const nextPath = useNextPath()
  const location = useLocation()

  if (isLoading) return <FullPageLoader />
  if (session) return <Navigate to={withAuthRedirectError(nextPath, location)} replace />

  return <Outlet />
}

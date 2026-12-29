import { Navigate, Outlet, useLocation } from 'react-router'
import { paths } from '@/lib/paths'
import { FullPageLoader } from '@/components/layout/full-page-loader'
import { useAuth } from '@/features/auth/use-auth'
import { withNextPath } from '@/features/auth/auth-paths'
import { toPathWithoutAuthParams, withAuthRedirectError } from '@/features/auth/auth-redirect-error'
import { AuthRedirectErrorNotice } from '@/features/auth/auth-redirect-error-notice'

export function ProtectedRoute() {
  const { session, isLoading, hasSignedOutExplicitly } = useAuth()
  const location = useLocation()

  if (isLoading) return <FullPageLoader />

  if (!session) {
    const loginPath = hasSignedOutExplicitly
      ? paths.login
      : withNextPath(paths.login, toPathWithoutAuthParams(location))
    return <Navigate to={withAuthRedirectError(loginPath, location)} replace />
  }

  return (
    <>
      <AuthRedirectErrorNotice />
      <Outlet />
    </>
  )
}

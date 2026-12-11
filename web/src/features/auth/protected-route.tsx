import { Navigate, Outlet, useLocation } from 'react-router'
import { paths } from '@/lib/paths'
import { FullPageLoader } from '@/components/layout/full-page-loader'
import { useAuth } from '@/features/auth/use-auth'
import { withNextPath } from '@/features/auth/auth-paths'

export function ProtectedRoute() {
  const { session, isLoading, hasSignedOutExplicitly } = useAuth()
  const location = useLocation()

  if (isLoading) return <FullPageLoader />

  if (!session) {
    const requestedPath = `${location.pathname}${location.search}${location.hash}`
    const loginPath = hasSignedOutExplicitly ? paths.login : withNextPath(paths.login, requestedPath)
    return <Navigate to={loginPath} replace />
  }

  return <Outlet />
}

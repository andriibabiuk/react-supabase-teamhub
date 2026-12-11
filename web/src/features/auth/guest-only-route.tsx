import { Navigate, Outlet } from 'react-router'
import { FullPageLoader } from '@/components/layout/full-page-loader'
import { useAuth } from '@/features/auth/use-auth'
import { useNextPath } from '@/features/auth/auth-paths'

export function GuestOnlyRoute() {
  const { session, isLoading } = useAuth()
  const nextPath = useNextPath()

  if (isLoading) return <FullPageLoader />
  if (session) return <Navigate to={nextPath} replace />

  return <Outlet />
}

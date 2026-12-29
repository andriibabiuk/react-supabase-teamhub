import { Navigate, useLocation } from 'react-router'
import { DEFAULT_SIGNED_IN_PATH } from '@/lib/paths'
import { withAuthRedirectError } from '@/features/auth/auth-redirect-error'

export function HomeRedirect() {
  const location = useLocation()
  return <Navigate to={withAuthRedirectError(DEFAULT_SIGNED_IN_PATH, location)} replace />
}

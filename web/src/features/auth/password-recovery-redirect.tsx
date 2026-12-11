import { Navigate, useLocation } from 'react-router'
import { paths } from '@/lib/paths'
import { useAuth } from '@/features/auth/use-auth'

export function PasswordRecoveryRedirect() {
  const { isPasswordRecovery } = useAuth()
  const { pathname } = useLocation()

  if (isPasswordRecovery && pathname !== paths.updatePassword) {
    return <Navigate to={paths.updatePassword} replace />
  }
  return null
}

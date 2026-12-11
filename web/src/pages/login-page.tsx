import { useEffect } from 'react'
import { AuthPageContainer } from '@/features/auth/components/auth-page-container'
import { LoginForm } from '@/features/auth/components/login-form'
import { useAuth } from '@/features/auth/use-auth'

export function LoginPage() {
  const { clearExplicitSignOut } = useAuth()

  useEffect(() => {
    clearExplicitSignOut()
  }, [clearExplicitSignOut])

  return (
    <AuthPageContainer>
      <LoginForm />
    </AuthPageContainer>
  )
}

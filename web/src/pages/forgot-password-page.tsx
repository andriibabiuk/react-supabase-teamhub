import { AuthPageContainer } from '@/features/auth/components/auth-page-container'
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form'

export function ForgotPasswordPage() {
  return (
    <AuthPageContainer>
      <ForgotPasswordForm />
    </AuthPageContainer>
  )
}

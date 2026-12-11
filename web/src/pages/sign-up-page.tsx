import { AuthPageContainer } from '@/features/auth/components/auth-page-container'
import { SignUpForm } from '@/features/auth/components/sign-up-form'

export function SignUpPage() {
  return (
    <AuthPageContainer>
      <SignUpForm />
    </AuthPageContainer>
  )
}

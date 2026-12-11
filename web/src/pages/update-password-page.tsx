import { Link } from 'react-router'
import { paths } from '@/lib/paths'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FullPageLoader } from '@/components/layout/full-page-loader'
import { AuthPageContainer } from '@/features/auth/components/auth-page-container'
import { UpdatePasswordForm } from '@/features/auth/components/update-password-form'
import { useAuth } from '@/features/auth/use-auth'

function ExpiredResetLinkCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-medium text-lg tracking-normal">Reset link is invalid or expired</CardTitle>
        <CardDescription>Request a new password reset email to continue.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild className="w-full">
          <Link to={paths.forgotPassword}>Send a new reset link</Link>
        </Button>
      </CardContent>
    </Card>
  )
}

export function UpdatePasswordPage() {
  const { session, isLoading } = useAuth()

  if (isLoading) return <FullPageLoader />

  return <AuthPageContainer>{session ? <UpdatePasswordForm /> : <ExpiredResetLinkCard />}</AuthPageContainer>
}

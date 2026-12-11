import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router'

import { cn } from '@/lib/utils'
import { paths } from '@/lib/paths'
import { supabase } from '@/lib/supabase'
import { getAuthErrorMessage } from '@/features/auth/auth-error-message'
import { toAbsoluteAppUrl } from '@/features/auth/auth-paths'
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/features/auth/auth-schemas'
import { AuthFormField } from '@/features/auth/components/auth-form-field'
import { FormError } from '@/features/auth/components/form-error'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export function ForgotPasswordForm({ className, ...props }: React.ComponentPropsWithoutRef<'div'>) {
  const [isEmailSent, setIsEmailSent] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  const handleForgotPassword = async ({ email }: ForgotPasswordValues) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: toAbsoluteAppUrl(paths.updatePassword),
    })
    if (error) {
      setError('root.server', { message: getAuthErrorMessage(error) })
      return
    }
    setIsEmailSent(true)
  }

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      {isEmailSent ? (
        <Card>
          <CardHeader>
            <CardTitle className="font-medium text-lg tracking-normal">Check your email</CardTitle>
            <CardDescription>Password reset instructions sent</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              If you registered using your email and password, you will receive a password reset
              email.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="font-medium text-lg tracking-normal">Reset your password</CardTitle>
            <CardDescription>
              Type in your email and we&apos;ll send you a link to reset your password
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(handleForgotPassword)} noValidate>
              <div className="flex flex-col gap-6">
                <AuthFormField
                  id="email"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  placeholder="m@example.com"
                  required
                  error={errors.email?.message}
                  {...register('email')}
                />
                <FormError message={errors.root?.server?.message} />
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? 'Sending...' : 'Send reset email'}
                </Button>
              </div>
              <div className="mt-4 text-center text-sm">
                Already have an account?{' '}
                <Link to={paths.login} className="underline underline-offset-4">
                  Sign in
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

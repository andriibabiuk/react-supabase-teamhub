import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router'

import { cn } from '@/lib/utils'
import { paths } from '@/lib/paths'
import { supabase } from '@/lib/supabase'
import { getAuthErrorMessage } from '@/features/auth/auth-error-message'
import { toAbsoluteAppUrl, useNextPath, withNextPath } from '@/features/auth/auth-paths'
import { signUpSchema, type SignUpValues } from '@/features/auth/auth-schemas'
import { GoogleSignIn } from '@/features/auth/components/google-sign-in'
import { ResendConfirmation } from '@/features/auth/components/resend-confirmation'
import { FormField } from '@/components/form/form-field'
import { FormError } from '@/components/form/form-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function SignUpForm({ className, ...props }: React.ComponentPropsWithoutRef<'div'>) {
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null)
  const nextPath = useNextPath()
  const loginPath = withNextPath(paths.login, nextPath)
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: '', email: '', password: '', repeatPassword: '' },
  })

  const handleSignUp = async ({ fullName, email, password }: SignUpValues) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: toAbsoluteAppUrl(nextPath),
        data: { full_name: fullName },
      },
    })
    if (error) {
      setError('root.server', { message: getAuthErrorMessage(error) })
      return
    }
    setConfirmationSentTo(email)
  }

  const handleUseDifferentEmail = () => {
    reset()
    setConfirmationSentTo(null)
  }

  if (confirmationSentTo) {
    return (
      <div className={cn('flex flex-col gap-6', className)} {...props}>
        <Card>
          <CardHeader>
            <CardTitle className="font-medium text-lg tracking-normal">Check your email</CardTitle>
            <CardDescription>
              We sent a confirmation link to <span className="font-medium text-foreground">{confirmationSentTo}</span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Open the link in that email to confirm your account. You will be signed in automatically.
            </p>
            <p className="text-sm text-muted-foreground">
              If you already have an account,{' '}
              <Link to={loginPath} className="text-foreground underline underline-offset-4">
                sign in instead
              </Link>
              .
            </p>
            <ResendConfirmation email={confirmationSentTo} nextPath={nextPath} startWithCooldown />
            <Button variant="outline" className="w-full" onClick={handleUseDifferentEmail}>
              Use a different email
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle className="font-medium text-lg tracking-normal">Sign up</CardTitle>
          <CardDescription>Create a new account</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(handleSignUp)} noValidate>
            <div className="flex flex-col gap-6">
              <FormField
                id="full-name"
                label="Full name"
                type="text"
                autoComplete="name"
                required
                error={errors.fullName?.message}
                {...register('fullName')}
              />
              <FormField
                id="email"
                label="Email"
                type="email"
                autoComplete="email"
                placeholder="m@example.com"
                required
                error={errors.email?.message}
                {...register('email')}
              />
              <FormField
                id="password"
                label="Password"
                type="password"
                autoComplete="new-password"
                required
                error={errors.password?.message}
                {...register('password')}
              />
              <FormField
                id="repeat-password"
                label="Repeat password"
                type="password"
                autoComplete="new-password"
                required
                error={errors.repeatPassword?.message}
                {...register('repeatPassword')}
              />
              <FormError message={errors.root?.server?.message} />
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Creating an account...' : 'Sign up'}
              </Button>
              <GoogleSignIn nextPath={nextPath} onError={(message) => setError('root.server', { message })} />
            </div>
            <div className="mt-4 text-center text-sm">
              Already have an account?{' '}
              <Link to={loginPath} className="underline underline-offset-4">
                Sign in
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router'

import { cn } from '@/lib/utils'
import { paths } from '@/lib/paths'
import { supabase } from '@/lib/supabase'
import { getAuthErrorMessage } from '@/features/auth/auth-error-message'
import { useNextPath, withNextPath } from '@/features/auth/auth-paths'
import { getAuthRedirectError } from '@/features/auth/auth-redirect-error'
import { loginSchema, type LoginValues } from '@/features/auth/auth-schemas'
import { GoogleSignIn } from '@/features/auth/components/google-sign-in'
import { ResendConfirmation } from '@/features/auth/components/resend-confirmation'
import { FormField } from '@/components/form/form-field'
import { FormError } from '@/components/form/form-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function LoginForm({ className, ...props }: React.ComponentPropsWithoutRef<'div'>) {
  const nextPath = useNextPath()
  const location = useLocation()
  const navigate = useNavigate()
  const [redirectError] = useState(() => getAuthRedirectError(location))
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  useEffect(() => {
    if (redirectError) navigate(withNextPath(paths.login, nextPath), { replace: true })
  }, [redirectError, navigate, nextPath])

  const handleLogin = async (values: LoginValues) => {
    const { error } = await supabase.auth.signInWithPassword(values)
    setUnconfirmedEmail(error?.code === 'email_not_confirmed' ? values.email : null)
    if (error) setError('root.server', { message: getAuthErrorMessage(error) })
  }

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle className="font-medium text-lg tracking-normal">Sign in</CardTitle>
          <CardDescription>Enter your email below to sign in to your account</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(handleLogin)} noValidate>
            <div className="flex flex-col gap-6">
              <FormField
                id="email"
                label="Email"
                type="email"
                autoComplete="email"
                placeholder="m@example.com"
                required
                error={errors.email?.message}
                {...register('email', { onChange: () => setUnconfirmedEmail(null) })}
              />
              <FormField
                id="password"
                label="Password"
                type="password"
                autoComplete="current-password"
                required
                error={errors.password?.message}
                labelAction={
                  <Link
                    to={paths.forgotPassword}
                    className="ml-auto inline-block text-sm underline-offset-4 hover:underline"
                  >
                    Forgot your password?
                  </Link>
                }
                {...register('password')}
              />
              <FormError message={errors.root?.server?.message ?? redirectError} />
              {unconfirmedEmail && <ResendConfirmation email={unconfirmedEmail} nextPath={nextPath} />}
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Signing in...' : 'Sign in'}
              </Button>
              <GoogleSignIn nextPath={nextPath} onError={(message) => setError('root.server', { message })} />
            </div>
            <div className="mt-4 text-center text-sm">
              Don&apos;t have an account?{' '}
              <Link to={withNextPath(paths.signUp, nextPath)} className="underline underline-offset-4">
                Sign up
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

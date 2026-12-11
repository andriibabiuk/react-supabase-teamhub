import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router'

import { cn } from '@/lib/utils'
import { paths } from '@/lib/paths'
import { supabase } from '@/lib/supabase'
import { getAuthErrorMessage } from '@/features/auth/auth-error-message'
import { useNextPath, withNextPath } from '@/features/auth/auth-paths'
import { loginSchema, type LoginValues } from '@/features/auth/auth-schemas'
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

export function LoginForm({ className, ...props }: React.ComponentPropsWithoutRef<'div'>) {
  const nextPath = useNextPath()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const handleLogin = async (values: LoginValues) => {
    const { error } = await supabase.auth.signInWithPassword(values)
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
              <AuthFormField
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
              <FormError message={errors.root?.server?.message} />
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Signing in...' : 'Sign in'}
              </Button>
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

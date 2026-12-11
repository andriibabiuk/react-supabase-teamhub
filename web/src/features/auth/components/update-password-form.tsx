import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router'

import { cn } from '@/lib/utils'
import { DEFAULT_SIGNED_IN_PATH } from '@/lib/paths'
import { supabase } from '@/lib/supabase'
import { getAuthErrorMessage } from '@/features/auth/auth-error-message'
import { updatePasswordSchema, type UpdatePasswordValues } from '@/features/auth/auth-schemas'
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

export function UpdatePasswordForm({ className, ...props }: React.ComponentPropsWithoutRef<'div'>) {
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdatePasswordValues>({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: { password: '', repeatPassword: '' },
  })

  const handleUpdatePassword = async ({ password }: UpdatePasswordValues) => {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setError('root.server', { message: getAuthErrorMessage(error) })
      return
    }
    navigate(DEFAULT_SIGNED_IN_PATH, { replace: true })
  }

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle className="font-medium text-lg tracking-normal">Reset your password</CardTitle>
          <CardDescription>Please enter your new password below.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(handleUpdatePassword)} noValidate>
            <div className="flex flex-col gap-6">
              <AuthFormField
                id="password"
                label="New password"
                type="password"
                autoComplete="new-password"
                placeholder="New password"
                required
                error={errors.password?.message}
                {...register('password')}
              />
              <AuthFormField
                id="repeat-password"
                label="Repeat new password"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat new password"
                required
                error={errors.repeatPassword?.message}
                {...register('repeatPassword')}
              />
              <FormError message={errors.root?.server?.message} />
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : 'Save new password'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

import { z } from 'zod'

const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 72
const MAX_FULL_NAME_LENGTH = 200

const email = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .pipe(z.email('Enter a valid email address'))

const fullName = z
  .string()
  .trim()
  .min(1, 'Full name is required')
  .max(MAX_FULL_NAME_LENGTH, `Full name must be at most ${MAX_FULL_NAME_LENGTH} characters`)

const currentPassword = z.string().min(1, 'Password is required')

const newPassword = z
  .string()
  .min(1, 'Password is required')
  .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
  .max(MAX_PASSWORD_LENGTH, `Password must be at most ${MAX_PASSWORD_LENGTH} characters`)

const repeatPassword = z.string().min(1, 'Repeat your password')

const passwordsMatch = (values: { password: string; repeatPassword: string }) =>
  values.password === values.repeatPassword

const passwordsDoNotMatch = { message: 'Passwords do not match', path: ['repeatPassword'] }

export const loginSchema = z.object({
  email,
  password: currentPassword,
})

export const signUpSchema = z
  .object({
    fullName,
    email,
    password: newPassword,
    repeatPassword,
  })
  .refine(passwordsMatch, passwordsDoNotMatch)

export const forgotPasswordSchema = z.object({
  email,
})

export const updatePasswordSchema = z
  .object({
    password: newPassword,
    repeatPassword,
  })
  .refine(passwordsMatch, passwordsDoNotMatch)

export type LoginValues = z.infer<typeof loginSchema>
export type SignUpValues = z.infer<typeof signUpSchema>
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
export type UpdatePasswordValues = z.infer<typeof updatePasswordSchema>

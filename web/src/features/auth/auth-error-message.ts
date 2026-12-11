import { isAuthError } from '@supabase/supabase-js'
import { getErrorMessage } from '@/lib/errors'

const EMAIL_NOT_CONFIRMED_MESSAGE =
  'Your email address is not confirmed yet. Open the confirmation link we sent to your inbox, then sign in.'

export function getAuthErrorMessage(error: unknown) {
  if (isAuthError(error) && error.code === 'email_not_confirmed') return EMAIL_NOT_CONFIRMED_MESSAGE
  return getErrorMessage(error)
}

import { isAuthError } from '@supabase/supabase-js'
import { getErrorMessage } from '@/lib/errors'

const AUTH_ERROR_MESSAGES = new Map([
  [
    'email_not_confirmed',
    'Your email address is not confirmed yet. Open the confirmation link we sent to your inbox, then sign in.',
  ],
  [
    'over_email_send_rate_limit',
    'We cannot send another email yet. Wait a minute and try again. If that does not help, try again in an hour.',
  ],
  ['over_request_rate_limit', 'Too many attempts. Wait a few minutes and try again.'],
])

export function getAuthErrorMessage(error: unknown) {
  const message = isAuthError(error) && error.code ? AUTH_ERROR_MESSAGES.get(error.code) : undefined
  return message ?? getErrorMessage(error)
}

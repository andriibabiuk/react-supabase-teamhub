import { useEffect, useState } from 'react'
import { isAuthError } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabase'
import { getAuthErrorMessage } from '@/features/auth/auth-error-message'
import { toAbsoluteAppUrl } from '@/features/auth/auth-paths'
import { FormError } from '@/components/form/form-error'
import { Button } from '@/components/ui/button'

const COOLDOWN_MS = 60_000

type ResendConfirmationProps = {
  email: string
  nextPath: string
  startWithCooldown?: boolean
}

export function ResendConfirmation({ email, nextPath, startWithCooldown = false }: ResendConfirmationProps) {
  const [now, setNow] = useState(() => Date.now())
  const [cooldownEndsAt, setCooldownEndsAt] = useState(startWithCooldown ? now + COOLDOWN_MS : 0)
  const [isSending, setIsSending] = useState(false)
  const [isSent, setIsSent] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string>()
  const secondsLeft = Math.max(0, Math.ceil((cooldownEndsAt - now) / 1000))
  const isCoolingDown = secondsLeft > 0

  useEffect(() => {
    if (!isCoolingDown) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [isCoolingDown])

  const startCooldown = () => {
    const startedAt = Date.now()
    setNow(startedAt)
    setCooldownEndsAt(startedAt + COOLDOWN_MS)
  }

  const handleResend = async () => {
    setIsSending(true)
    setIsSent(false)
    setErrorMessage(undefined)
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: toAbsoluteAppUrl(nextPath) },
    })
    setIsSending(false)
    if (error) setErrorMessage(getAuthErrorMessage(error))
    else setIsSent(true)
    if (!error || (isAuthError(error) && error.status === 429)) startCooldown()
  }

  const getButtonLabel = () => {
    if (isSending) return 'Sending...'
    if (isCoolingDown) return `Resend confirmation email (${secondsLeft}s)`
    return 'Resend confirmation email'
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={isSending || isCoolingDown}
        onClick={handleResend}
      >
        {getButtonLabel()}
      </Button>
      {isSent && (
        <p role="status" className="text-sm text-muted-foreground">
          If this email address is waiting for confirmation, we sent it a new link. Use the newest email and check your
          spam folder.
        </p>
      )}
      <FormError message={errorMessage} />
    </div>
  )
}

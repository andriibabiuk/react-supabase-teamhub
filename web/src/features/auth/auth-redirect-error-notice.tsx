import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { getAuthRedirectError, toPathWithoutAuthParams } from '@/features/auth/auth-redirect-error'

export function AuthRedirectErrorNotice() {
  const location = useLocation()
  const navigate = useNavigate()
  const [message, setMessage] = useState(() => getAuthRedirectError(location))

  useEffect(() => {
    if (getAuthRedirectError(location)) navigate(toPathWithoutAuthParams(location), { replace: true })
  }, [location, navigate])

  if (!message) return null

  return (
    <div className="mb-6 flex items-center justify-between gap-4 rounded-lg border px-4 py-3">
      <p role="alert" className="text-sm text-destructive">
        {message}
      </p>
      <Button type="button" variant="outline" size="sm" onClick={() => setMessage(undefined)}>
        Dismiss
      </Button>
    </div>
  )
}

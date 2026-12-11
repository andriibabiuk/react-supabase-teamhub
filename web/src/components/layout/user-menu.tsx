import { useState } from 'react'
import { useNavigate } from 'react-router'
import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/errors'
import { paths } from '@/lib/paths'
import { useAuth } from '@/features/auth/use-auth'

export function UserMenu() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)

  if (!user) return null

  const handleSignOut = async () => {
    setIsSigningOut(true)
    setSignOutError(null)
    try {
      await signOut()
      navigate(paths.login, { replace: true })
    } catch (error: unknown) {
      setSignOutError(getErrorMessage(error, 'Could not sign out. Please try again.'))
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-3">
      {signOutError && (
        <p role="alert" className="text-sm text-destructive">
          {signOutError}
        </p>
      )}
      <span className="hidden text-sm text-muted-foreground sm:inline">{user.email}</span>
      <Button variant="outline" size="sm" onClick={handleSignOut} disabled={isSigningOut}>
        <LogOut aria-hidden="true" />
        {isSigningOut ? 'Signing out...' : 'Sign out'}
      </Button>
    </div>
  )
}

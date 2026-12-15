import { paths } from '@/lib/paths'
import { supabase } from '@/lib/supabase'
import { getAuthErrorMessage } from '@/features/auth/auth-error-message'
import { toAbsoluteAppUrl, withNextPath } from '@/features/auth/auth-paths'
import { Button } from '@/components/ui/button'

type GoogleSignInProps = {
  nextPath: string
  onError: (message: string) => void
}

export function GoogleSignIn({ nextPath, onError }: GoogleSignInProps) {
  const handleClick = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: toAbsoluteAppUrl(withNextPath(paths.login, nextPath)) },
    })
    if (error) onError(getAuthErrorMessage(error))
  }

  return (
    <>
      <div className="relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:border-t after:border-border">
        <span className="relative z-10 bg-card px-2 text-muted-foreground">or</span>
      </div>
      <Button type="button" variant="outline" className="w-full" onClick={handleClick}>
        Continue with Google
      </Button>
    </>
  )
}

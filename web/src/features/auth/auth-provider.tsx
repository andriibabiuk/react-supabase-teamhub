import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { queryClient } from '@/lib/query-client'
import { AuthContext, type AuthState } from '@/features/auth/auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false)
  const [hasSignedOutExplicitly, setHasSignedOutExplicitly] = useState(false)

  useEffect(() => {
    let isActive = true

    supabase.auth.getSession().then(({ data }) => {
      if (!isActive) return
      setSession(data.session)
      setIsLoading(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      setIsLoading(false)

      if (event === 'PASSWORD_RECOVERY') setIsPasswordRecovery(true)
      if (event === 'USER_UPDATED' || event === 'SIGNED_OUT') setIsPasswordRecovery(false)
      if (event === 'SIGNED_IN') setHasSignedOutExplicitly(false)
      if (event === 'SIGNED_OUT') queryClient.clear()
    })

    return () => {
      isActive = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  const clearExplicitSignOut = useCallback(() => setHasSignedOutExplicitly(false), [])

  const signOut = useCallback(async () => {
    setHasSignedOutExplicitly(true)
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) {
      setHasSignedOutExplicitly(false)
      throw error
    }
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      session,
      user: session?.user ?? null,
      isLoading,
      isPasswordRecovery,
      hasSignedOutExplicitly,
      clearExplicitSignOut,
      signOut,
    }),
    [session, isLoading, isPasswordRecovery, hasSignedOutExplicitly, clearExplicitSignOut, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

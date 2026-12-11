import { createContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'

export type AuthState = {
  session: Session | null
  user: User | null
  isLoading: boolean
  isPasswordRecovery: boolean
  hasSignedOutExplicitly: boolean
  clearExplicitSignOut: () => void
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

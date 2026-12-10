import { createMiddleware } from 'hono/factory'
import { ApiError } from './errors.ts'
import { createUserClient, type TypedSupabaseClient } from './supabase.ts'

export type AuthUser = {
  id: string
  email: string | null
}

export type AppEnv = {
  Variables: {
    user: AuthUser
    supabase: TypedSupabaseClient
  }
}

const unauthorized = (message: string) => new ApiError(401, 'UNAUTHORIZED', message)

export async function getCurrentUser(
  authorization: string | undefined,
): Promise<{ user: AuthUser; supabase: TypedSupabaseClient }> {
  const token = /^Bearer\s+(\S+)$/i.exec(authorization ?? '')?.[1]
  if (!token) {
    throw unauthorized('Missing or malformed Authorization header')
  }

  const supabase = createUserClient(`Bearer ${token}`)
  const { data, error } = await supabase.auth.getClaims(token)
  const claims = data?.claims

  if (error || !claims?.sub || claims.role !== 'authenticated') {
    throw unauthorized('Invalid or expired token')
  }

  return {
    user: { id: claims.sub, email: typeof claims.email === 'string' ? claims.email : null },
    supabase,
  }
}

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const { user, supabase } = await getCurrentUser(c.req.header('Authorization'))
  c.set('user', user)
  c.set('supabase', supabase)
  await next()
})

import { Hono } from 'hono'
import { cors } from '../_shared/cors.ts'
import { requireAuth, type AppEnv } from '../_shared/auth.ts'
import { ApiError, fromPostgrestError, handleError, routeNotFound } from '../_shared/errors.ts'
import { ok } from '../_shared/response.ts'
import { createTeamSchema, joinTeamSchema, parseJsonBody } from '../_shared/schemas.ts'
import type { Tables } from '../_shared/database.types.ts'

type TeamRow = Pick<Tables<'teams'>, 'id' | 'name' | 'invite_code' | 'created_at'>

const toTeamDto = (team: TeamRow) => ({
  id: team.id,
  name: team.name,
  inviteCode: team.invite_code,
  createdAt: team.created_at,
})

const app = new Hono<AppEnv>().basePath('/teams')

app.use('*', cors)
app.use('*', requireAuth)
app.onError(handleError)
app.notFound(routeNotFound)

app.post('/create', async (c) => {
  const { name } = await parseJsonBody(c, createTeamSchema)
  const { data, error } = await c.get('supabase').rpc('create_team', { p_name: name })
  if (error) throw fromPostgrestError(error, 'Team')
  return ok(toTeamDto(data), 201)
})

app.post('/join', async (c) => {
  const { inviteCode } = await parseJsonBody(c, joinTeamSchema)
  const { data, error } = await c.get('supabase').rpc('join_team', { p_invite_code: inviteCode })
  if (error) throw fromPostgrestError(error, 'Team')
  return ok(toTeamDto(data))
})

app.get('/me', async (c) => {
  const { data, error } = await c
    .get('supabase')
    .from('teams')
    .select('id, name, invite_code, created_at, members:profiles!profiles_team_id_fkey(id, full_name, avatar_url)')
    .maybeSingle()

  if (error) throw fromPostgrestError(error, 'Team')
  if (!data) throw new ApiError(404, 'NO_TEAM', 'You are not a member of any team')

  const members = data.members
    .map((m) => ({ id: m.id, fullName: m.full_name, avatarUrl: m.avatar_url }))
    .sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? ''))

  return ok({ ...toTeamDto(data), members })
})

export default { fetch: app.fetch }

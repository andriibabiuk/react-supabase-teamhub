import { Hono, type Context } from 'hono'
import { cors } from '../_shared/cors.ts'
import { requireAuth, type AppEnv } from '../_shared/auth.ts'
import { ApiError, fromPostgrestError, handleError, routeNotFound } from '../_shared/errors.ts'
import { ok } from '../_shared/response.ts'
import { parseJsonBody } from '../_shared/validation.ts'
import type { Tables } from '../_shared/database.types.ts'
import { createTeamSchema, joinTeamSchema, TEAM_CONSTRAINT_MESSAGES } from './schemas.ts'

type TeamRow = Pick<Tables<'teams'>, 'id' | 'name' | 'invite_code' | 'created_at'>

const toTeamDto = (team: TeamRow) => ({
  id: team.id,
  name: team.name,
  inviteCode: team.invite_code,
  createdAt: team.created_at,
})

async function createTeam(c: Context<AppEnv>) {
  const { name } = await parseJsonBody(c, createTeamSchema)
  const { data, error } = await c.get('supabase').rpc('create_team', { p_name: name })
  if (error) throw fromPostgrestError(error, 'Team', TEAM_CONSTRAINT_MESSAGES)
  return ok(toTeamDto(data), 201)
}

async function joinTeam(c: Context<AppEnv>) {
  const { inviteCode } = await parseJsonBody(c, joinTeamSchema)
  const { data, error } = await c.get('supabase').rpc('join_team', { p_invite_code: inviteCode })
  if (error) throw fromPostgrestError(error, 'Team', TEAM_CONSTRAINT_MESSAGES)
  if (!data?.id) throw new ApiError(400, 'BUSINESS_RULE_VIOLATION', 'Invalid invite code')
  return ok(toTeamDto(data), 201)
}

async function getMyTeam(c: Context<AppEnv>) {
  const { data, error } = await c
    .get('supabase')
    .from('teams')
    .select('id, name, invite_code, created_at, members:profiles!profiles_team_id_fkey(id, full_name, avatar_url)')
    .maybeSingle()

  if (error) throw fromPostgrestError(error, 'Team', TEAM_CONSTRAINT_MESSAGES)
  if (!data) throw new ApiError(404, 'NO_TEAM', 'You are not a member of any team')

  const members = data.members
    .map((m) => ({ id: m.id, fullName: m.full_name, avatarUrl: m.avatar_url }))
    .sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? ''))

  return ok({ ...toTeamDto(data), members })
}

const app = new Hono<AppEnv>().basePath('/teams')

app.use('*', cors)
app.use('*', requireAuth)
app.onError(handleError)
app.notFound(routeNotFound)

app.post('/', createTeam)
app.post('/memberships', joinTeam)
app.get('/me', getMyTeam)

export default { fetch: app.fetch }

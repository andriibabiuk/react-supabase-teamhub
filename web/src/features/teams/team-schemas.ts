import { z } from 'zod'

const MAX_TEAM_NAME_LENGTH = 100

export const createTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Team name is required')
    .max(MAX_TEAM_NAME_LENGTH, `Team name must be at most ${MAX_TEAM_NAME_LENGTH} characters`),
})

export const joinTeamSchema = z.object({
  inviteCode: z.string().trim().min(1, 'Invite code is required').toUpperCase(),
})

export type CreateTeamValues = z.infer<typeof createTeamSchema>
export type JoinTeamValues = z.infer<typeof joinTeamSchema>

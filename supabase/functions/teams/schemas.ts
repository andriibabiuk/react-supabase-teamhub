import { z } from 'zod'
import type { ConstraintMessages } from '../_shared/errors.ts'

export const TEAM_CONSTRAINT_MESSAGES: ConstraintMessages = {
  teams_name_check: 'Team name must be between 1 and 100 characters',
}

export const createTeamSchema = z.strictObject({
  name: z
    .string({ error: 'name is required' })
    .trim()
    .min(1, 'Team name is required')
    .max(100, 'Team name must be at most 100 characters'),
})

export const joinTeamSchema = z.strictObject({
  inviteCode: z
    .string({ error: 'inviteCode is required' })
    .trim()
    .min(1, 'Invite code is required')
    .max(32, 'Invalid invite code'),
})

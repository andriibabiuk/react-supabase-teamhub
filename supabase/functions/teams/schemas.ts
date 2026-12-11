import { z } from 'zod'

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

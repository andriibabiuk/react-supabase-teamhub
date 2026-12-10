import { z } from 'zod'
import type { Context } from 'hono'
import { ApiError } from './errors.ts'

export const PRODUCT_STATUSES = ['draft', 'active', 'deleted'] as const

export const idSchema = z.guid('Invalid id')

const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value)
const optionalParam = <T extends z.ZodType>(schema: T) => z.preprocess(emptyToUndefined, schema.optional())

const dateOrDateTime = z.union([z.iso.date(), z.iso.datetime({ offset: true })], {
  error: 'Must be a date (YYYY-MM-DD) or an ISO 8601 date-time',
})

export const isDateOnly = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)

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

const title = z
  .string({ error: 'title must be a string' })
  .trim()
  .min(1, 'Title is required')
  .max(200, 'Title must be at most 200 characters')

const description = z
  .string({ error: 'description must be a string or null' })
  .trim()
  .max(5000, 'Description must be at most 5000 characters')
  .nullable()

const imagePath = z
  .string({ error: 'imagePath must be a string or null' })
  .trim()
  .min(1, 'imagePath cannot be empty')
  .max(500, 'imagePath must be at most 500 characters')
  .nullable()

export const createProductSchema = z.strictObject({
  title,
  description: description.optional(),
  imagePath: imagePath.optional(),
})

export const updateProductSchema = z
  .strictObject({
    title: title.optional(),
    description: description.optional(),
    imagePath: imagePath.optional(),
  })
  .refine(
    (v) => v.title !== undefined || v.description !== undefined || v.imagePath !== undefined,
    'Provide at least one of: title, description, imagePath',
  )

export const productListQuerySchema = z
  .object({
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1, 'page must be >= 1').default(1)),
    pageSize: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1, 'pageSize must be >= 1').max(50, 'pageSize must be <= 50').default(10),
    ),
    status: optionalParam(z.enum(PRODUCT_STATUSES, { error: `status must be one of: ${PRODUCT_STATUSES.join(', ')}` })),
    createdFrom: optionalParam(dateOrDateTime),
    createdTo: optionalParam(dateOrDateTime),
    createdBy: optionalParam(z.guid('createdBy must be a valid id')),
    search: optionalParam(z.string().trim().min(1).max(200, 'search must be at most 200 characters')),
  })
  .refine(
    (q) => !q.createdFrom || !q.createdTo || Date.parse(q.createdFrom) <= Date.parse(q.createdTo),
    { message: 'createdFrom must be before or equal to createdTo', path: ['createdFrom'] },
  )

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input)
  if (result.success) return result.data

  const issues = result.error.issues.map((issue) => ({
    field: issue.path.length ? issue.path.join('.') : null,
    message: issue.message,
  }))
  const message = issues.map((i) => (i.field ? `${i.field}: ${i.message}` : i.message)).join('; ')
  throw new ApiError(400, 'VALIDATION_ERROR', message, issues)
}

export async function parseJsonBody<T extends z.ZodType>(c: Context, schema: T): Promise<z.output<T>> {
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Request body must be valid JSON')
  }
  return parse(schema, body)
}

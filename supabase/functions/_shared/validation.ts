import type { z } from 'zod'
import type { Context } from 'hono'
import { ApiError } from './errors.ts'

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

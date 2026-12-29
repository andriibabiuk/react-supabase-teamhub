import type { PostgrestError } from '@supabase/supabase-js'
import { fail } from './response.ts'

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export const notFound = (resource = 'Resource') =>
  new ApiError(404, 'NOT_FOUND', `${resource} not found`)

export type ConstraintMessages = Record<string, string>

export function fromPostgrestError(
  error: PostgrestError,
  resource = 'Resource',
  constraintMessages: ConstraintMessages = {},
): ApiError {
  switch (error.code) {
    case '42501':
      return new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action')
    case 'P0001':
    case '22023':
      return new ApiError(400, 'BUSINESS_RULE_VIOLATION', error.message)
    case 'PT429':
      return new ApiError(429, 'TOO_MANY_ATTEMPTS', error.message)
    case '23514': {
      const constraint = /constraint "([^"]+)"/.exec(error.message)?.[1]
      const message = (constraint && constraintMessages[constraint]) ?? 'A value violates a data constraint'
      return new ApiError(400, 'VALIDATION_ERROR', message)
    }
    case '22007':
    case '22008':
    case '22009':
    case '22P02':
      return new ApiError(400, 'VALIDATION_ERROR', 'Invalid input value')
    case '22P05':
    case 'PGRST102':
      return new ApiError(400, 'VALIDATION_ERROR', 'Text contains characters that are not supported')
    case '23503':
      return new ApiError(400, 'VALIDATION_ERROR', 'Referenced record does not exist')
    case '23505':
      return new ApiError(409, 'CONFLICT', 'Record already exists')
    case 'P0002':
    case 'PGRST116':
      return notFound(resource)
    default:
      console.error('Unhandled database error', error)
      return new ApiError(500, 'INTERNAL_ERROR', 'Unexpected database error')
  }
}

export function handleError(err: unknown): Response {
  if (err instanceof ApiError) {
    return fail(err.status, err.code, err.message, err.details)
  }
  console.error('Unhandled error', err)
  return fail(500, 'INTERNAL_ERROR', 'Internal server error')
}

export const routeNotFound = () => fail(404, 'NOT_FOUND', 'Route not found')

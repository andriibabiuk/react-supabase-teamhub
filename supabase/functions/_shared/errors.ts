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

const CHECK_CONSTRAINT_MESSAGES: Record<string, string> = {
  products_image_path_check: 'imagePath must point to a file inside your team folder: {team_id}/{file}',
  products_title_check: 'Title must be between 1 and 200 characters',
  products_description_check: 'Description must be at most 5000 characters',
  teams_name_check: 'Team name must be between 1 and 100 characters',
  profiles_full_name_check: 'Full name must be at most 200 characters',
}

export function fromPostgrestError(error: PostgrestError, resource = 'Resource'): ApiError {
  switch (error.code) {
    case '42501':
      return new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action')
    case 'P0001':
    case '22023':
      return new ApiError(400, 'BUSINESS_RULE_VIOLATION', error.message)
    case '23514': {
      const constraint = /constraint "([^"]+)"/.exec(error.message)?.[1]
      const message = (constraint && CHECK_CONSTRAINT_MESSAGES[constraint]) ?? 'A value violates a data constraint'
      return new ApiError(400, 'VALIDATION_ERROR', message)
    }
    case '22P02':
      return new ApiError(400, 'VALIDATION_ERROR', 'Invalid input value')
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

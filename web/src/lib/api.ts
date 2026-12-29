import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js'
import { getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type {
  ApiErrorBody,
  ApiSuccessBody,
  CreateProductInput,
  CreateTeamInput,
  JoinTeamInput,
  Product,
  ProductListParams,
  ProductPage,
  PublishProductInput,
  Team,
  TeamWithMembers,
  UpdateProductInput,
} from '@/types/api'

class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE'

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false
  const { error } = value as { error: unknown }
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'string' &&
    typeof (error as { message?: unknown }).message === 'string'
  )
}

function isApiSuccessBody<T>(value: unknown): value is ApiSuccessBody<T> {
  return typeof value === 'object' && value !== null && 'data' in value
}

async function readErrorResponse(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null)
  if (isApiErrorBody(body)) {
    return new ApiError(response.status, body.error.code, body.error.message, body.error.details)
  }
  return new ApiError(response.status, 'HTTP_ERROR', response.statusText || 'Request failed')
}

async function toApiError(error: unknown): Promise<ApiError> {
  if (error instanceof FunctionsHttpError) {
    return readErrorResponse(error.context as Response)
  }
  if (error instanceof FunctionsRelayError) {
    return new ApiError(502, 'RELAY_ERROR', 'The API is temporarily unreachable')
  }
  if (error instanceof FunctionsFetchError) {
    return new ApiError(0, 'NETWORK_ERROR', 'Could not reach the API. Check your connection.')
  }
  return new ApiError(0, 'UNKNOWN_ERROR', getErrorMessage(error))
}

async function request<T>(method: HttpMethod, path: string, body?: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke<unknown>(path, { method, body })
  if (error) throw await toApiError(error)
  if (!isApiSuccessBody<T>(data)) {
    throw new ApiError(0, 'INVALID_RESPONSE', 'The API returned an unexpected response')
  }
  return data.data
}

function withQuery(path: string, params: Record<string, string | number | undefined>): string {
  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') searchParams.set(key, String(value))
  }
  const queryString = searchParams.toString()
  return queryString ? `${path}?${queryString}` : path
}

const productPath = (productId: string) => `products/${encodeURIComponent(productId)}`

export const teamsApi = {
  create: (input: CreateTeamInput) => request<Team>('POST', 'teams', input),
  join: (input: JoinTeamInput) => request<Team>('POST', 'teams/memberships', input),
  getMine: () => request<TeamWithMembers>('GET', 'teams/me'),
}

export const productsApi = {
  list: (params: ProductListParams = {}) => request<ProductPage>('GET', withQuery('products', params)),
  get: (productId: string) => request<Product>('GET', productPath(productId)),
  create: (input: CreateProductInput) => request<Product>('POST', 'products', input),
  update: (productId: string, input: UpdateProductInput) => request<Product>('PATCH', productPath(productId), input),
  publish: (productId: string, input: PublishProductInput) =>
    request<Product>('POST', `${productPath(productId)}/publish`, input),
  remove: (productId: string) => request<Product>('DELETE', productPath(productId)),
}

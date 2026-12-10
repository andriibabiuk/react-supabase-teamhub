export type SuccessBody<T> = { data: T }

export type ErrorBody = {
  error: {
    code: string
    message: string
    details?: unknown
  }
}

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8' }

export function ok<T>(data: T, status = 200): Response {
  const body: SuccessBody<T> = { data }
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS })
}

export function fail(status: number, code: string, message: string, details?: unknown): Response {
  const body: ErrorBody = {
    error: details === undefined ? { code, message } : { code, message, details },
  }
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS })
}

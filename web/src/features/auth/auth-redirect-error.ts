const FALLBACK_REDIRECT_ERROR_MESSAGE = 'Sign-in failed. Please try again.'
const EXPIRED_LINK_MESSAGE =
  'This link has expired or was already used. If your email is not confirmed yet, sign in with your password on the login page to resend the confirmation email.'

const ERROR_PARAMS = ['error', 'error_code', 'error_description']
const AUTH_PARAMS = [
  ...ERROR_PARAMS,
  'access_token',
  'refresh_token',
  'provider_token',
  'provider_refresh_token',
  'code',
  'sb',
]

type UrlParts = {
  search: string
  hash: string
}

function parseUrlParts({ search, hash }: UrlParts) {
  return [new URLSearchParams(search), new URLSearchParams(hash.replace(/^#/, ''))]
}

export function getAuthRedirectError(location: UrlParts) {
  for (const params of parseUrlParts(location)) {
    if (params.get('error_code') === 'otp_expired') return EXPIRED_LINK_MESSAGE
    const description = params.get('error_description')?.trim()
    if (description) return description
    if (params.has('error') || params.has('error_code')) return FALLBACK_REDIRECT_ERROR_MESSAGE
  }
  return undefined
}

export function withAuthRedirectError(path: string, location: UrlParts) {
  const source = parseUrlParts(location).find((params) => ERROR_PARAMS.some((name) => params.has(name)))
  if (!source) return path
  const errorParams = new URLSearchParams([...source].filter(([name]) => ERROR_PARAMS.includes(name)))
  return `${path.split('#')[0]}#${errorParams}`
}

export function toPathWithoutAuthParams({ pathname, search, hash }: UrlParts & { pathname: string }) {
  const [searchParams, hashParams] = parseUrlParts({ search, hash })
  for (const name of AUTH_PARAMS) searchParams.delete(name)
  const query = searchParams.toString()
  const hasAuthHash = AUTH_PARAMS.some((name) => hashParams.has(name))
  return `${pathname}${query && `?${query}`}${hasAuthHash ? '' : hash}`
}

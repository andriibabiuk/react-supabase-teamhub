const FALLBACK_REDIRECT_ERROR_MESSAGE = 'Sign-in failed. Please try again.'

type UrlParts = {
  search: string
  hash: string
}

export function getAuthRedirectError({ search, hash }: UrlParts) {
  for (const params of [new URLSearchParams(search), new URLSearchParams(hash.replace(/^#/, ''))]) {
    const description = params.get('error_description')?.trim()
    if (description) return description
    if (params.has('error') || params.has('error_code')) return FALLBACK_REDIRECT_ERROR_MESSAGE
  }
  return undefined
}

import { useSearchParams } from 'react-router'
import { safeNextPath } from '@/lib/safe-next-path'
import { DEFAULT_SIGNED_IN_PATH } from '@/lib/paths'

const NEXT_PATH_PARAM = 'next'

export function useNextPath() {
  const [searchParams] = useSearchParams()
  return safeNextPath(searchParams.get(NEXT_PATH_PARAM), DEFAULT_SIGNED_IN_PATH)
}

export function withNextPath(path: string, nextPath: string) {
  if (nextPath === DEFAULT_SIGNED_IN_PATH) return path
  return `${path}?${new URLSearchParams({ [NEXT_PATH_PARAM]: nextPath })}`
}

export function toAbsoluteAppUrl(path: string) {
  return new URL(path, window.location.origin).toString()
}

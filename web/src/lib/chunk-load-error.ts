const RELOADED_AT_KEY = 'chunk-load-error-reloaded-at'
const RELOAD_GUARD_MS = 60_000

const chunkLoadErrors = new WeakSet<Error>()

window.addEventListener('vite:preloadError', (event) => chunkLoadErrors.add(event.payload))

export function isChunkLoadError(error: unknown) {
  return error instanceof Error && chunkLoadErrors.has(error)
}

export function canReloadAutomatically() {
  if (!navigator.onLine) return false
  try {
    return Date.now() - Number(window.sessionStorage.getItem(RELOADED_AT_KEY)) > RELOAD_GUARD_MS
  } catch {
    return false
  }
}

export function reloadAutomatically() {
  window.sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()))
  window.location.reload()
}

// After a deploy, an open tab still points at the previous build's hashed chunks,
// which no longer exist. The fix is one reload to pick up the new build.
// Guarded so a genuinely broken chunk cannot cause a reload loop.
const KEY = 'chunk-reload-at'

export function isChunkLoadError(message: string | undefined): boolean {
  return !!message && /dynamically imported module|importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(message)
}

export function reloadOnceForNewDeploy(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0)
    if (Date.now() - last < 30_000) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    // sessionStorage unavailable: reload once anyway
  }
  window.location.reload()
  return true
}

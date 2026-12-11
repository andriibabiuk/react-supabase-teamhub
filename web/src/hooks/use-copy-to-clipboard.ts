import { useCallback, useEffect, useRef, useState } from 'react'

const FEEDBACK_DURATION_MS = 2000

export type CopyStatus = 'idle' | 'copied' | 'failed'

async function writeToClipboard(text: string) {
  if (!navigator.clipboard?.writeText) throw new Error('Clipboard is not available')
  await navigator.clipboard.writeText(text)
}

export function useCopyToClipboard() {
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle')
  const resetTimerRef = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(resetTimerRef.current), [])

  const copy = useCallback(async (text: string) => {
    window.clearTimeout(resetTimerRef.current)
    try {
      await writeToClipboard(text)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
    resetTimerRef.current = window.setTimeout(() => setCopyStatus('idle'), FEEDBACK_DURATION_MS)
  }, [])

  return { copy, copyStatus }
}

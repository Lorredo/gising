import { useEffect, useState } from 'react'
import type { NativeStatus, ParaPoPlugin } from '../../services/native/paraPo'

/**
 * The Android app's permission and battery state. Re-checked whenever Para Po
 * comes back to the foreground, e.g. after the rider changes a setting.
 */
export function useNativeStatus(
  api: ParaPoPlugin | undefined,
  doc: Document | undefined = globalThis.document,
): NativeStatus | null {
  const [status, setStatus] = useState<NativeStatus | null>(null)

  useEffect(() => {
    if (!api) return
    let cancelled = false
    const refresh = () => {
      api
        .status()
        .then((next) => {
          if (!cancelled) setStatus(next)
        })
        .catch(() => {})
    }
    refresh()
    const onVisible = () => {
      if (doc?.visibilityState === 'visible') refresh()
    }
    doc?.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      doc?.removeEventListener('visibilitychange', onVisible)
    }
  }, [api, doc])

  return status
}

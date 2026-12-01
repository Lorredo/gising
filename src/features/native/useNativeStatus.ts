import { useCallback, useEffect, useState } from 'react'
import type { NativeStatus, ParaPoPlugin } from '../../services/native/paraPo'

/**
 * The Android app's permission and battery state. Re-checked whenever Para Po
 * comes back to the foreground (e.g. after the rider changes a setting), and
 * on request (e.g. after a permission dialog, which doesn't background it).
 */
export function useNativeStatus(
  api: ParaPoPlugin | undefined,
  doc: Document | undefined = globalThis.document,
): { status: NativeStatus | null; refresh: () => void } {
  const [status, setStatus] = useState<NativeStatus | null>(null)
  const [checks, setChecks] = useState(0)
  const refresh = useCallback(() => setChecks((n) => n + 1), [])

  useEffect(() => {
    if (!api) return
    let cancelled = false
    const check = () => {
      api
        .status()
        .then((next) => {
          if (!cancelled) setStatus(next)
        })
        .catch(() => {})
    }
    check()
    const onVisible = () => {
      if (doc?.visibilityState === 'visible') check()
    }
    doc?.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      doc?.removeEventListener('visibilitychange', onVisible)
    }
  }, [api, doc, checks])

  return { status, refresh }
}

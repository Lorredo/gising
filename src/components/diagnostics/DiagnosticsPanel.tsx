import { useEffect, useState } from 'react'
import { copy } from '../../content/copy'
import {
  buildDiagnostics,
  type DiagnosticsInput,
} from '../../features/diagnostics/buildDiagnostics'

/** Shows the diagnostics text (refreshed every second), with a copy button. */
export function DiagnosticsPanel({ input }: { input: DiagnosticsInput }) {
  const [copied, setCopied] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const text = buildDiagnostics(input, now)

  return (
    <div className="mt-3 space-y-2">
      <p className="font-semibold text-ink">{copy.diagnostics.title}</p>
      <p className="text-xs text-ink/70">{copy.diagnostics.hint}</p>
      <pre className="max-h-48 overflow-auto rounded-lg bg-ink/5 p-2 text-[11px] leading-snug whitespace-pre-wrap text-ink">
        {text}
      </pre>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard
            ?.writeText(text)
            .then(() => setCopied(true))
            .catch(() => {})
        }}
        className="rounded-lg border border-navy/20 px-3 py-1.5 text-sm font-semibold text-navy hover:bg-navy/5 focus-visible:ring-2 focus-visible:ring-navy focus-visible:outline-none"
      >
        {copied ? copy.diagnostics.copied : copy.diagnostics.copy}
      </button>
    </div>
  )
}

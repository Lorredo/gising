import { useEffect, useState } from 'react'
import { copy } from '../../content/copy'
import {
  buildDiagnostics,
  type DiagnosticsInput,
} from '../../features/diagnostics/buildDiagnostics'
import { ListButton } from '../ui/ListGroup'

/** Copy a plain-text report for the developer, or look at it first. */
export function DiagnosticsPanel({ input }: { input: DiagnosticsInput }) {
  const [copied, setCopied] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const text = buildDiagnostics(input, now)

  return (
    <>
      <ListButton
        label={copied ? copy.diagnostics.copied : copy.diagnostics.copy}
        description={copy.diagnostics.hint}
        chevron={false}
        onClick={() => {
          void navigator.clipboard
            ?.writeText(text)
            .then(() => setCopied(true))
            .catch(() => {})
        }}
      />
      <details className="px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium text-muted">
          {copy.diagnostics.show}
        </summary>
        <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-canvas p-2 text-[11px] leading-snug whitespace-pre-wrap text-fg">
          {text}
        </pre>
      </details>
    </>
  )
}

import type { ReactNode } from 'react'
import { CircleAlert, Info, TriangleAlert } from 'lucide-react'
import { FOCUS_RING } from './focus'

export type StatusTone = 'info' | 'warning' | 'error'

type StatusPillProps = {
  tone?: StatusTone
  children: ReactNode
  /** Optional actions, like "Fix" or "OK". Keep it to one or two. */
  actions?: Array<{ label: string; onClick: () => void }>
}

const ICONS = {
  info: <Info size={18} aria-hidden="true" className="text-muted" />,
  warning: (
    <TriangleAlert size={18} aria-hidden="true" className="text-accent" />
  ),
  error: <CircleAlert size={18} aria-hidden="true" className="text-danger" />,
}

/**
 * The one line of status above the bottom card. Errors interrupt screen
 * readers (alert); everything else waits its turn (status).
 */
export function StatusPill({
  tone = 'info',
  children,
  actions = [],
}: StatusPillProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="flex items-center gap-3 rounded-2xl bg-canvas px-4 py-3 text-sm text-fg shadow-float"
    >
      <span className="shrink-0">{ICONS[tone]}</span>
      <span className="min-w-0 flex-1">{children}</span>
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          onClick={action.onClick}
          className={`-my-1 min-h-9 shrink-0 rounded-full bg-surface px-3 text-sm font-semibold ${FOCUS_RING}`}
        >
          {action.label}
        </button>
      ))}
    </div>
  )
}

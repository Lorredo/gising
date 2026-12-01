import { type ReactNode, useId } from 'react'
import { ChevronRight } from 'lucide-react'
import { FOCUS_RING } from './focus'

/** A titled group of rows, like a section of a settings screen. */
export function ListGroup({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h2
        id={id}
        className="px-4 text-xs font-semibold tracking-wide text-muted uppercase"
      >
        {title}
      </h2>
      <div className="divide-y divide-line overflow-hidden rounded-2xl bg-surface">
        {children}
      </div>
    </section>
  )
}

type RowText = {
  label: string
  /** A second, smaller line. */
  description?: ReactNode
}

function Text({ label, description }: RowText) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-medium text-fg">{label}</span>
      {description && (
        <span className="mt-0.5 block text-sm text-muted">{description}</span>
      )}
    </span>
  )
}

const ROW = 'flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left'

/** A row with something on the right: a value, a button, a switch. */
export function ListRow({
  trailing,
  ...text
}: RowText & { trailing?: ReactNode }) {
  return (
    <div className={ROW}>
      <Text {...text} />
      {trailing}
    </div>
  )
}

/** A whole row that's one button (opens something, or does something). */
export function ListButton({
  value,
  onClick,
  chevron = true,
  ...text
}: RowText & {
  /** Current value, shown before the chevron. */
  value?: string
  onClick: () => void
  chevron?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${ROW} active:bg-line ${FOCUS_RING} focus-visible:ring-inset focus-visible:ring-offset-0`}
    >
      <Text {...text} />
      {value && <span className="text-sm text-muted">{value}</span>}
      {chevron && (
        <ChevronRight size={18} aria-hidden="true" className="text-muted" />
      )}
    </button>
  )
}

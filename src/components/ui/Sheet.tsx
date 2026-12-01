import { type ReactNode, useEffect, useId, useRef } from 'react'

type SheetProps = {
  title: string
  children: ReactNode
  /** Escape, a tap on the backdrop, or the Android back button. */
  onClose: () => void
  /** Buttons at the bottom; the first one gets focus. */
  actions: ReactNode
}

/**
 * A bottom sheet dialog. The app behind it is made inert by the caller (see
 * App), so focus and screen readers stay inside.
 */
export function Sheet({ title, children, onClose, actions }: SheetProps) {
  const titleId = useId()
  const actionsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    actionsRef.current?.querySelector('button')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-end justify-center bg-scrim sm:items-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md space-y-5 rounded-t-3xl bg-canvas p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-fg shadow-float sm:rounded-3xl"
      >
        <h2 id={titleId} className="text-xl font-bold">
          {title}
        </h2>
        {children}
        <div ref={actionsRef} className="flex flex-col gap-2">
          {actions}
        </div>
      </div>
    </div>
  )
}

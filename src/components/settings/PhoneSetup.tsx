import { Check } from 'lucide-react'
import { copy } from '../../content/copy'
import type { NativeStatus } from '../../services/native/paraPo'
import { ListRow } from '../ui/ListGroup'
import { FOCUS_RING } from '../ui/focus'

type PhoneSetupProps = {
  status: NativeStatus | null
  onOpenAppSettings: () => void
  onOpenFullScreenSettings: () => void
}

/**
 * The Android settings the alarm depends on, each either ticked or with a
 * button straight to the right system screen. Re-checked when Para Po comes
 * back to the foreground (useNativeStatus).
 */
export function PhoneSetup({
  status,
  onOpenAppSettings,
  onOpenFullScreenSettings,
}: PhoneSetupProps) {
  if (!status) return null
  return (
    <>
      <ListRow
        label={copy.settings.notifications}
        description={copy.settings.notificationsHint}
        trailing={
          <State
            what={copy.settings.notifications}
            ok={status.notificationsGranted}
            onFix={onOpenAppSettings}
          />
        }
      />
      <ListRow
        label={copy.settings.fullScreen}
        description={copy.settings.fullScreenHint}
        trailing={
          <State
            what={copy.settings.fullScreen}
            ok={status.fullScreenIntentAllowed}
            onFix={onOpenFullScreenSettings}
          />
        }
      />
      <ListRow
        label={copy.settings.battery}
        description={copy.settings.batteryHint}
        trailing={
          <State
            what={copy.settings.battery}
            ok={status.batteryUnrestricted}
            onFix={onOpenAppSettings}
          />
        }
      />
    </>
  )
}

function State({
  what,
  ok,
  onFix,
}: {
  what: string
  ok: boolean
  onFix: () => void
}) {
  if (ok) {
    return (
      <span className="flex shrink-0 items-center gap-1 text-sm text-muted">
        <Check size={16} aria-hidden="true" />
        {copy.settings.on}
      </span>
    )
  }
  return (
    <button
      type="button"
      onClick={onFix}
      aria-label={copy.settings.fixWhat(what)}
      className={`min-h-10 shrink-0 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent ${FOCUS_RING}`}
    >
      {copy.settings.fix}
    </button>
  )
}

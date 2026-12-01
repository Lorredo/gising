import { copy } from '../../content/copy'
import type { NativeStatus } from '../../services/native/paraPo'

type NativeSetupNoticesProps = {
  status: NativeStatus | null
  onOpenFullScreenSettings: () => void
  onOpenAppSettings: () => void
}

/** Android settings that stop the alarm working as well as it should. */
export function NativeSetupNotices({
  status,
  onOpenFullScreenSettings,
  onOpenAppSettings,
}: NativeSetupNoticesProps) {
  if (!status) return null
  return (
    <>
      {!status.notificationsGranted && (
        <Notice
          text={copy.native.notificationsOff}
          action={copy.native.openSettings}
          onAction={onOpenAppSettings}
        />
      )}
      {status.notificationsGranted && !status.fullScreenIntentAllowed && (
        <Notice
          text={copy.native.fullScreenOff}
          action={copy.native.allow}
          onAction={onOpenFullScreenSettings}
        />
      )}
    </>
  )
}

function Notice({
  text,
  action,
  onAction,
}: {
  text: string
  action: string
  onAction: () => void
}) {
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-xl bg-jeep-yellow/25 p-3 text-sm text-ink"
    >
      <p className="min-w-0 flex-1">{text}</p>
      <button
        type="button"
        onClick={onAction}
        className="shrink-0 rounded-lg bg-navy px-3 py-1.5 font-semibold text-white focus-visible:ring-2 focus-visible:ring-jeep-yellow focus-visible:outline-none"
      >
        {action}
      </button>
    </div>
  )
}

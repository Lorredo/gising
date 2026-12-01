import { copy } from '../../content/copy'
import type { NativeStatus } from '../../services/native/paraPo'

type NativeSetupNoticesProps = {
  status: NativeStatus | null
  onOpenFullScreenSettings: () => void
  onOpenAppSettings: () => void
  batteryTipDismissed?: boolean
  onDismissBatteryTip?: () => void
}

/** Android settings that stop the alarm working as well as it should. */
export function NativeSetupNotices({
  status,
  onOpenFullScreenSettings,
  onOpenAppSettings,
  batteryTipDismissed = false,
  onDismissBatteryTip,
}: NativeSetupNoticesProps) {
  if (!status) return null
  const setUp = status.notificationsGranted && status.fullScreenIntentAllowed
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
      {setUp && !status.batteryUnrestricted && !batteryTipDismissed && (
        <Notice
          text={copy.native.batteryTip}
          action={copy.native.openSettings}
          onAction={onOpenAppSettings}
          onDismiss={onDismissBatteryTip}
        />
      )}
    </>
  )
}

function Notice({
  text,
  action,
  onAction,
  onDismiss,
}: {
  text: string
  action: string
  onAction: () => void
  onDismiss?: (() => void) | undefined
}) {
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-xl bg-jeep-yellow/25 p-3 text-sm text-ink"
    >
      <p className="min-w-0 flex-1">{text}</p>
      <div className="flex shrink-0 flex-col gap-1">
        <button
          type="button"
          onClick={onAction}
          className="rounded-lg bg-navy px-3 py-1.5 font-semibold text-white focus-visible:ring-2 focus-visible:ring-jeep-yellow focus-visible:outline-none"
        >
          {action}
        </button>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg px-3 py-1 font-semibold text-navy hover:bg-navy/5 focus-visible:ring-2 focus-visible:ring-navy focus-visible:outline-none"
          >
            {copy.native.notNow}
          </button>
        )}
      </div>
    </div>
  )
}

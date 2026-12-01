import { useEffect, useState } from 'react'
import { copy } from '../../content/copy'
import type { Status } from '../../features/status/pickStatus'
import type { RideLog } from '../../lib/geo/rideLog'
import { StatusPill } from '../ui/StatusPill'

type StatusSlotProps = {
  status: Status | null
  stopName: string | undefined
  rideLog: RideLog | null
  onGettingOff: () => void
  onDismissLocationError: () => void
  onOpenSettings: () => void
  onDismissBatteryTip: () => void
  onDownloadRideLog: () => void
  onDiscardRideLog: () => void
}

/** The one line of status above the bottom card (see pickStatus). */
export function StatusSlot(props: StatusSlotProps) {
  const { status } = props
  if (!status) return null

  switch (status.kind) {
    case 'snoozed':
      return (
        <SnoozeCountdown until={status.until} onTurnOff={props.onGettingOff} />
      )
    case 'location-error': {
      const message = copy.location.errors[status.error]
      return (
        <StatusPill
          tone="error"
          actions={[
            {
              label: copy.location.dismiss,
              onClick: props.onDismissLocationError,
            },
          ]}
        >
          <span className="block font-semibold">{message.title}</span>
          <span className="block text-muted">{message.body}</span>
        </StatusPill>
      )
    }
    case 'alarm-setup':
      return (
        <StatusPill
          tone="warning"
          actions={[{ label: copy.status.fix, onClick: props.onOpenSettings }]}
        >
          {copy.status.alarmSetup}
        </StatusPill>
      )
    case 'gps-stale':
      return <StatusPill tone="warning">{copy.trip.gpsStale}</StatusPill>
    case 'signal':
      return (
        <StatusPill tone="warning">
          {status.error === 'timeout'
            ? copy.location.weakSignal
            : copy.location.signalLost}
        </StatusPill>
      )
    case 'poor-accuracy':
      return (
        <StatusPill tone="warning">
          {copy.trip.poorAccuracy(Math.round(status.accuracyM))}
        </StatusPill>
      )
    case 'started-near':
      return (
        <StatusPill>
          {copy.trip.startedNear(props.stopName ?? copy.trip.yourStop)}
        </StatusPill>
      )
    case 'ride-log': {
      const log = props.rideLog!
      const alarms = log.events.filter((e) => e.type === 'alarm').length
      return (
        <StatusPill
          actions={[
            { label: copy.record.download, onClick: props.onDownloadRideLog },
            { label: copy.record.discard, onClick: props.onDiscardRideLog },
          ]}
        >
          {copy.record.ready(log.readings.length, alarms)}
        </StatusPill>
      )
    }
    case 'offline':
      return <StatusPill tone="warning">{copy.status.offline}</StatusPill>
    case 'recording':
      return <StatusPill>{copy.record.recording}</StatusPill>
    case 'locating':
      return <StatusPill>{copy.location.locating}</StatusPill>
    case 'battery-tip':
      return (
        <StatusPill
          actions={[
            {
              label: copy.status.fix,
              onClick: () => {
                props.onDismissBatteryTip()
                props.onOpenSettings()
              },
            },
          ]}
        >
          {copy.status.batteryTip}
        </StatusPill>
      )
  }
}

/** "Snoozed. Ringing again in 42 s." with a way to say you're off. */
function SnoozeCountdown({
  until,
  onTurnOff,
}: {
  until: number
  onTurnOff: () => void
}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.ceil((until - now) / 1000))
  return (
    <StatusPill
      tone="warning"
      actions={[{ label: copy.alarm.stop, onClick: onTurnOff }]}
    >
      <span className="tabular-nums">{copy.alarm.snoozed(seconds)}</span>
    </StatusPill>
  )
}

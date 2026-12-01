import { LocateFixed, LocateIcon } from 'lucide-react'
import { copy } from '../../content/copy'
import type { TrackingStatus } from '../../features/location/useLocationTracking'

type LocateButtonProps = {
  status: TrackingStatus
  onClick: () => void
}

export function LocateButton({ status, onClick }: LocateButtonProps) {
  const tracking = status === 'tracking'
  const locating = status === 'locating'
  const label = tracking ? copy.location.recenter : copy.location.locate
  const Icon = tracking ? LocateFixed : LocateIcon

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-busy={locating}
      className="flex h-11 w-11 items-center justify-center rounded-full bg-canvas text-fg shadow-float focus-visible:ring-2 focus-visible:ring-fg focus-visible:outline-none"
    >
      <Icon
        size={22}
        strokeWidth={2}
        aria-hidden="true"
        // The familiar "you are here" blue, matching the dot on the map.
        className={`${tracking ? 'text-gps-blue' : ''} ${locating ? 'animate-pulse' : ''}`}
      />
    </button>
  )
}

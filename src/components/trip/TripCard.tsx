import { X } from 'lucide-react'
import { inMapCoverage } from '../../config/map'
import { copy } from '../../content/copy'
import type { Destination } from '../../features/trip/types'
import { formatDistance, formatLatLng } from '../../lib/geo/format'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { IconButton } from '../ui/IconButton'
import { RadiusChips } from './RadiusChips'

const stopName = (destination: Destination) =>
  destination.name ?? copy.setup.droppedPin

/** No stop yet: one line saying how to set one. */
export function PlanningCard() {
  return (
    <Card aria-label={copy.setup.sectionLabel}>
      <h2 className="text-lg font-bold">{copy.setup.emptyTitle}</h2>
      <p className="mt-1 text-muted">{copy.setup.emptyHint}</p>
    </Card>
  )
}

type StopCardProps = {
  destination: Destination
  radiusM: number
  onRadiusChange: (meters: number) => void
  distanceM: number | null
  accuracyM: number | null
  onClear: () => void
  onStart: () => void
}

/** A stop is set: check it, pick how early to ring, and go. */
export function StopCard({
  destination,
  radiusM,
  onRadiusChange,
  distanceM,
  accuracyM,
  onClear,
  onStart,
}: StopCardProps) {
  return (
    <Card aria-label={copy.setup.sectionLabel} className="space-y-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-bold">
            {stopName(destination)}
          </h2>
          {distanceM !== null ? (
            <p
              className="text-muted tabular-nums"
              data-testid="distance-readout"
            >
              {copy.setup.away(formatDistance(distanceM))}
              {accuracyM !== null && (
                <> · {copy.location.accuracy(accuracyM)}</>
              )}
            </p>
          ) : (
            <p className="text-sm text-muted">
              {destination.kind && <>{destination.kind} · </>}
              <span className="tabular-nums">{formatLatLng(destination)}</span>
            </p>
          )}
          {!inMapCoverage(destination) && (
            <p className="mt-1 text-sm text-muted">{copy.setup.outsideMap}</p>
          )}
        </div>
        <IconButton
          label={copy.setup.clear}
          icon={<X size={20} aria-hidden="true" />}
          onClick={onClear}
          className="-mt-2 -mr-2"
        />
      </div>
      <RadiusChips value={radiusM} onChange={onRadiusChange} />
      <Button block onClick={onStart} className="min-h-14 text-lg">
        {copy.trip.start}
      </Button>
    </Card>
  )
}

type ActiveCardProps = {
  destination: Destination
  distanceM: number | null
  /** The app keeps watching with the screen locked; the preview doesn't. */
  backgroundTracking: boolean
  onEnd: () => void
}

/** On the way: how far to go, that it's watching, and a quiet way out. */
export function ActiveCard({
  destination,
  distanceM,
  backgroundTracking,
  onEnd,
}: ActiveCardProps) {
  return (
    <Card aria-label={copy.setup.sectionLabel} className="space-y-3">
      <div>
        <h2 className="truncate text-sm font-semibold text-muted">
          {stopName(destination)}
        </h2>
        {distanceM !== null ? (
          <p data-testid="distance-readout" className="tabular-nums">
            <span className="text-4xl font-bold tracking-tight">
              {formatDistance(distanceM)}
            </span>{' '}
            <span className="ml-1 text-lg text-muted">{copy.trip.toGo}</span>
          </p>
        ) : (
          <p className="text-2xl font-bold">{copy.location.locating}</p>
        )}
      </div>
      <p className="flex items-start gap-2 text-sm text-muted">
        <span
          aria-hidden="true"
          className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent motion-safe:animate-pulse"
        />
        {backgroundTracking ? copy.trip.watching : copy.trip.watchingPreview}
      </p>
      <Button variant="secondary" block onClick={onEnd}>
        {copy.trip.end}
      </Button>
    </Card>
  )
}

/** After "I'm getting off". */
export function EndedCard({ onDone }: { onDone: () => void }) {
  return (
    <Card aria-label={copy.setup.sectionLabel} className="space-y-4">
      <div role="status">
        <h2 className="text-xl font-bold">{copy.trip.ended.title}</h2>
        <p className="text-muted">{copy.trip.ended.body}</p>
      </div>
      <Button block onClick={onDone}>
        {copy.trip.ended.done}
      </Button>
    </Card>
  )
}

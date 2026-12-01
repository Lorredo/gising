import { BellRing, Lock, MapPin } from 'lucide-react'
import type { ReactNode } from 'react'
import { copy } from '../../content/copy'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'

type TripIntroSheetProps = {
  /** Starts the trip. This tap is what lets the alarm make sound later. */
  onStart: () => void
  onCancel: () => void
}

/**
 * Shown before the first trip only: Para Po keeps working with the screen
 * locked as long as it isn't swiped away, and it asks for permissions next.
 */
export function TripIntroSheet({ onStart, onCancel }: TripIntroSheetProps) {
  return (
    <Sheet
      title={copy.tripIntro.title}
      onClose={onCancel}
      actions={
        <>
          <Button block onClick={onStart}>
            {copy.tripIntro.start}
          </Button>
          <Button variant="quiet" block onClick={onCancel}>
            {copy.tripIntro.cancel}
          </Button>
        </>
      }
    >
      <ul className="space-y-4">
        <Point icon={<Lock size={20} aria-hidden="true" />}>
          {copy.tripIntro.lockOk}
        </Point>
        <Point icon={<BellRing size={20} aria-hidden="true" />}>
          {copy.tripIntro.volume}
        </Point>
        <Point icon={<MapPin size={20} aria-hidden="true" />}>
          {copy.tripIntro.permissions}
        </Point>
      </ul>
    </Sheet>
  )
}

function Point({ icon, children }: { icon: ReactNode; children: string }) {
  return (
    <li className="flex gap-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface">
        {icon}
      </span>
      <span className="pt-2 text-muted">{children}</span>
    </li>
  )
}

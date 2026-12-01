import { RADIUS_CHOICES_M } from '../../config/trip'
import { copy } from '../../content/copy'
import { formatDistance } from '../../lib/geo/format'
import { Chip } from '../ui/Chip'

type RadiusChipsProps = {
  value: number
  onChange: (meters: number) => void
}

/**
 * The alert distance as three quick choices. A custom distance from Settings
 * shows up as an extra, selected chip in its place in the order.
 */
export function RadiusChips({ value, onChange }: RadiusChipsProps) {
  const choices: number[] = [...RADIUS_CHOICES_M]
  if (!choices.includes(value)) choices.push(value)
  choices.sort((a, b) => a - b)

  return (
    <div role="group" aria-label={copy.radius.label} className="space-y-2">
      <p aria-hidden="true" className="text-sm text-muted">
        {copy.radius.label}
      </p>
      <div className="flex flex-wrap gap-2">
        {choices.map((meters) => (
          <Chip
            key={meters}
            selected={meters === value}
            onClick={() => onChange(meters)}
          >
            {formatDistance(meters)}
          </Chip>
        ))}
      </div>
    </div>
  )
}

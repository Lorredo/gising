import { useId } from 'react'
import { RADIUS_MAX_M, RADIUS_MIN_M, RADIUS_STEP_M } from '../../config/trip'
import { copy } from '../../content/copy'
import { clampRadius, formatDistance } from '../../lib/geo/format'

type RadiusSliderProps = {
  value: number
  onChange: (meters: number) => void
}

export function RadiusSlider({ value, onChange }: RadiusSliderProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const label = formatDistance(value)

  return (
    <div className="space-y-2 px-4 py-3">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="font-medium text-fg">
          {copy.radius.label}
        </label>
        <output htmlFor={id} className="font-semibold text-fg tabular-nums">
          {label}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={RADIUS_MIN_M}
        max={RADIUS_MAX_M}
        step={RADIUS_STEP_M}
        value={value}
        aria-valuetext={label}
        aria-describedby={hintId}
        onChange={(event) =>
          onChange(
            clampRadius(
              Number(event.target.value),
              RADIUS_MIN_M,
              RADIUS_MAX_M,
              RADIUS_STEP_M,
            ),
          )
        }
        className="h-2 w-full cursor-pointer accent-fg"
      />
      <div className="flex justify-between text-xs text-muted" aria-hidden>
        <span>{formatDistance(RADIUS_MIN_M)}</span>
        <span>{formatDistance(RADIUS_MAX_M)}</span>
      </div>
      <p id={hintId} className="text-sm text-muted">
        {copy.radius.hint}
      </p>
    </div>
  )
}

import { Pause, Play, X } from 'lucide-react'
import { useId, useSyncExternalStore } from 'react'
import { copy } from '../../content/copy'
import type { Destination } from '../../features/trip/types'
import { formatDistance } from '../../lib/geo/format'
import type { SimController } from '../../services/location/simulatedProvider'
import { FOCUS_RING } from '../ui/focus'

const RATES = [1, 10, 50] as const

type SimPanelProps = {
  controller: SimController
  suggestedStop: Destination
  onUseStop: (stop: Destination) => void
  /** Where "Exit demo" goes (real GPS). Absent in the preview: no way out. */
  exitHref?: string | undefined
}

/** The demo ride's controls: one small floating panel over the map. */
export function SimPanel({
  controller,
  suggestedStop,
  onUseStop,
  exitHref,
}: SimPanelProps) {
  const state = useSyncExternalStore(controller.subscribe, controller.getState)
  const progressId = useId()

  const progressText = copy.sim.progressText(
    formatDistance(state.progressM),
    formatDistance(state.totalM),
  )
  const badge = (
    <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-on-accent">
      {copy.sim.badge}
    </span>
  )
  const exit = exitHref && (
    <a
      href={exitHref}
      aria-label={copy.sim.exit}
      title={copy.sim.exit}
      className={`-my-1 -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface ${FOCUS_RING}`}
    >
      <X size={18} aria-hidden="true" />
    </a>
  )

  // Positioned by the parent, in the overlay stack above the map.
  return (
    <section
      aria-label={copy.sim.label}
      className="pointer-events-auto space-y-2 rounded-2xl bg-canvas p-3 text-fg shadow-float"
    >
      {!state.running ? (
        <>
          <div className="flex items-center gap-2">
            {badge}
            <p className="min-w-0 flex-1 truncate text-sm text-muted">
              {copy.sim.startHint}
            </p>
            {exit}
          </div>
          {suggestedStop.name && (
            <button
              type="button"
              onClick={() => onUseStop(suggestedStop)}
              className={`min-h-10 w-full rounded-xl bg-surface px-3 text-sm font-semibold ${FOCUS_RING}`}
            >
              {copy.sim.useStop(suggestedStop.name)}
            </button>
          )}
        </>
      ) : (
        // While riding, two short rows so the map stays visible.
        <>
          <div className="flex items-center gap-2">
            {badge}
            <button
              type="button"
              onClick={state.playing ? controller.pause : controller.play}
              aria-label={state.playing ? copy.sim.pause : copy.sim.play}
              title={state.playing ? copy.sim.pause : copy.sim.play}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface ${FOCUS_RING}`}
            >
              {state.playing ? (
                <Pause size={16} aria-hidden="true" />
              ) : (
                <Play size={16} aria-hidden="true" />
              )}
            </button>
            <div
              role="group"
              aria-label={copy.sim.speed}
              className="flex overflow-hidden rounded-full bg-surface"
            >
              {RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  aria-pressed={state.rate === rate}
                  onClick={() => controller.setRate(rate)}
                  className={`min-h-9 px-3 text-sm font-semibold tabular-nums ${FOCUS_RING} ${
                    state.rate === rate ? 'bg-fg text-canvas' : ''
                  }`}
                >
                  {rate}×
                </button>
              ))}
            </div>
            <span className="flex-1" />
            {exit}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor={progressId} className="sr-only">
              {copy.sim.progress}
            </label>
            <input
              id={progressId}
              type="range"
              min={0}
              max={Math.round(state.totalM)}
              step={50}
              value={Math.round(state.progressM)}
              aria-valuetext={progressText}
              onChange={(event) => controller.seek(Number(event.target.value))}
              className="h-2 min-w-0 flex-1 cursor-pointer accent-fg"
            />
            <p className="shrink-0 text-xs text-muted tabular-nums">
              {progressText}
            </p>
          </div>
        </>
      )}
    </section>
  )
}

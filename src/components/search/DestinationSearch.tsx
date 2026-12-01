import { ArrowRight, LoaderCircle, Search } from 'lucide-react'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { copy } from '../../content/copy'
import {
  geocoder as defaultGeocoder,
  type Geocoder,
  MIN_QUERY_LENGTH,
  normalizeQuery,
  type Place,
} from '../../services/geocoding'
import { FOCUS_RING } from '../ui/focus'
import { type PlaceSearchState, usePlaceSearch } from './usePlaceSearch'

type DestinationSearchProps = {
  onPick: (place: Place) => void
  geocoder?: Geocoder
}

export function DestinationSearch({
  onPick,
  geocoder = defaultGeocoder,
}: DestinationSearchProps) {
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [tooShort, setTooShort] = useState(false)
  const { state, search, reset } = usePlaceSearch(geocoder)
  const loading = state.status === 'loading'

  // Close the results when the user taps outside (for example, on the map).
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setOpen(true)
    if (normalizeQuery(query).length < MIN_QUERY_LENGTH) {
      setTooShort(true)
      reset()
      return
    }
    setTooShort(false)
    void search(query)
  }

  function handlePick(place: Place) {
    setQuery(place.name)
    setOpen(false)
    reset()
    inputRef.current?.blur() // hides the on-screen keyboard
    onPick(place)
  }

  const message = tooShort ? copy.search.tooShort : statusMessage(state)

  return (
    <div
      ref={rootRef}
      className="pointer-events-auto relative min-w-0 flex-1"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false)
      }}
    >
      <form
        role="search"
        onSubmit={handleSubmit}
        className="flex h-12 items-center gap-1 rounded-full bg-canvas pr-1 pl-4 shadow-float focus-within:ring-2 focus-within:ring-fg"
      >
        <Search size={18} aria-hidden="true" className="shrink-0 text-muted" />
        <label htmlFor={id} className="sr-only">
          {copy.search.label}
        </label>
        <input
          ref={inputRef}
          id={id}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => {
            if (state.status !== 'idle' || tooShort) setOpen(true)
          }}
          placeholder={copy.search.placeholder}
          className="h-full min-w-0 flex-1 bg-transparent px-2 text-base text-fg placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {/* Shown once there's something to search for; Enter works too. */}
        {(query.trim() !== '' || loading) && (
          <button
            type="submit"
            disabled={loading}
            aria-label={loading ? copy.search.searching : copy.search.submit}
            title={copy.search.submit}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fg text-canvas ${FOCUS_RING}`}
          >
            {loading ? (
              <LoaderCircle
                size={18}
                aria-hidden="true"
                className="animate-spin"
              />
            ) : (
              <ArrowRight size={18} aria-hidden="true" />
            )}
          </button>
        )}
      </form>

      <p role="status" aria-live="polite" className="sr-only">
        {message}
      </p>

      {open && (tooShort || state.status !== 'idle') && (
        // Floats over whatever is below (e.g. the demo panel).
        <div className="absolute inset-x-0 top-full z-10 mt-2 overflow-hidden rounded-2xl bg-canvas shadow-float">
          {state.status === 'done' && state.places.length > 0 && !tooShort ? (
            <>
              <ul
                aria-label={copy.search.resultsFound(state.places.length)}
                className="max-h-[45vh] divide-y divide-line overflow-y-auto"
              >
                {state.places.map((place) => (
                  <li key={place.id}>
                    <button
                      type="button"
                      onClick={() => handlePick(place)}
                      className="block w-full px-4 py-3 text-left hover:bg-surface focus-visible:bg-surface focus-visible:outline-none"
                    >
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold text-fg">
                          {place.name}
                        </span>
                        {place.kind && (
                          <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted">
                            {place.kind}
                          </span>
                        )}
                      </span>
                      {place.address && (
                        <span className="block truncate text-sm text-muted">
                          {place.address}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="border-t border-line px-4 py-2 text-[11px] text-muted">
                {copy.search.credit}
              </p>
            </>
          ) : (
            message && (
              <p
                className={`px-4 py-3 text-sm ${state.status === 'error' && !tooShort ? 'text-danger' : 'text-muted'}`}
              >
                {message}
              </p>
            )
          )}
        </div>
      )}
    </div>
  )
}

function statusMessage(state: PlaceSearchState): string {
  switch (state.status) {
    case 'idle':
      return ''
    case 'loading':
      return copy.search.searching
    case 'done':
      return state.places.length === 0
        ? copy.search.noResults
        : copy.search.resultsFound(state.places.length)
    case 'error':
      return copy.search.errors[state.kind]
  }
}

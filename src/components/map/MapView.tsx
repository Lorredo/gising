import {
  type Map as LeafletMap,
  type Marker as LeafletMarker,
  latLng,
  latLngBounds,
  type PointTuple,
} from 'leaflet'
import { useEffect, useMemo, useRef } from 'react'
import {
  Circle,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import {
  ACTIVE_TILES,
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  MIN_ZOOM,
} from '../../config/map'
import { copy } from '../../content/copy'
import type { TrackingStatus } from '../../features/location/useLocationTracking'
import type { LatLng } from '../../lib/geo/types'
import type { LocationFix } from '../../services/location/types'
import { destinationIcon } from './destinationIcon'
import { LocateButton } from './LocateButton'
import { MapControl } from './MapControl'
import { UserLocationLayer } from './UserLocationLayer'

/** Read once: Leaflet's animation options can't change after creation. */
const prefersReducedMotion =
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

/** Ask the map to frame a place. A new object triggers a new move. */
export type MapFocusRequest = {
  center: LatLng
  radiusM: number
}

/** During a trip: keep the rider and their stop on screen. */
export type FollowTarget = {
  user: LatLng
  stop: LatLng
  radiusM: number
}

type MapViewProps = {
  destination: LatLng | null
  radiusM: number
  focus: MapFocusRequest | null
  onDestinationChange: (next: LatLng) => void
  userFix: LocationFix | null
  locateStatus: TrackingStatus
  onLocate: () => void
  /** Null when not following (no trip, or the user panned away). */
  follow?: FollowTarget | null
  /** The user dragged the map: stop following until they tap locate. */
  onUserPan?: () => void
  /** Height of whatever floats over the top of the map (search, demo panel). */
  topInsetPx?: number
  /** Height of whatever floats over the bottom (the trip card, status). */
  bottomInsetPx?: number
}

/** The parts of the map hidden under floating UI, in pixels. */
type Insets = { top: number; bottom: number }

/** The alert zone, in the accent colour (see the tokens in index.css). */
const RADIUS_STYLE = {
  className: 'para-po-radius',
  color: '#FFB703',
  weight: 2.5,
  fillColor: '#FFB703',
  fillOpacity: 0.2,
}

export function MapView({
  destination,
  radiusM,
  focus,
  onDestinationChange,
  userFix,
  locateStatus,
  onLocate,
  follow = null,
  onUserPan,
  topInsetPx = 80,
  bottomInsetPx = 0,
}: MapViewProps) {
  const insets = useMemo(
    () => ({ top: topInsetPx, bottom: bottomInsetPx }),
    [topInsetPx, bottomInsetPx],
  )
  return (
    <MapContainer
      center={[DEFAULT_CENTER.lat, DEFAULT_CENTER.lng]}
      zoom={DEFAULT_ZOOM}
      minZoom={MIN_ZOOM}
      zoomControl={false}
      zoomAnimation={!prefersReducedMotion}
      fadeAnimation={!prefersReducedMotion}
      markerZoomAnimation={!prefersReducedMotion}
      className="h-full w-full"
      aria-label={copy.map.label}
    >
      <TileLayer
        url={ACTIVE_TILES.url}
        attribution={ACTIVE_TILES.attribution}
        maxZoom={ACTIVE_TILES.maxZoom}
      />
      {/* No zoom buttons: pinch (or scroll) to zoom keeps the map clean. */}
      <MapControl position="bottomright">
        <LocateButton status={locateStatus} onClick={onLocate} />
      </MapControl>
      <FitContainer />
      <LiftControls bottomPx={bottomInsetPx} />
      <TapToPick onPick={onDestinationChange} onPan={onUserPan} />
      <MapFocus request={focus} insets={insets} />
      <KeepInView target={follow} insets={insets} />
      {destination && (
        <>
          <Circle
            center={[destination.lat, destination.lng]}
            radius={radiusM}
            pathOptions={RADIUS_STYLE}
            interactive={false}
          />
          <DestinationMarker
            position={destination}
            onMove={onDestinationChange}
          />
        </>
      )}
      {userFix && <UserLocationLayer fix={userFix} />}
    </MapContainer>
  )
}

function TapToPick({
  onPick,
  onPan,
}: {
  onPick: (next: LatLng) => void
  onPan?: (() => void) | undefined
}) {
  useMapEvents({
    click(event) {
      onPick({ lat: event.latlng.lat, lng: event.latlng.lng })
    },
    dragstart() {
      onPan?.()
    },
  })
  return null
}

/**
 * Leaflet measures its container once. When the trip panel grows or shrinks,
 * the map's box changes size; tell Leaflet so it fills the new space instead
 * of leaving a grey band.
 */
function FitContainer() {
  const map = useMap()
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
  return null
}

/**
 * Keeps Leaflet's bottom controls (locate, attribution) above the card that
 * floats over the bottom of the map. (MapContainer's style can't change
 * after mount, so this sets a CSS variable on the container; see index.css.)
 */
function LiftControls({ bottomPx }: { bottomPx: number }) {
  const map = useMap()
  useEffect(() => {
    map.getContainer().style.setProperty('--pp-map-bottom', `${bottomPx}px`)
  }, [map, bottomPx])
  return null
}

const reduceMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/**
 * The overlays' share of the map, capped so at least a third of its height
 * is left to frame things into (on a short screen they can cover most of it).
 */
function clampInsets(map: LeafletMap, insets: Insets): Insets {
  const height = map.getSize().y
  const room = height * (2 / 3)
  const total = insets.top + insets.bottom
  if (total <= room) return insets
  const scale = room / total
  return { top: insets.top * scale, bottom: insets.bottom * scale }
}

/** Padding that keeps framed things clear of the overlays on the map. */
function framePadding(map: LeafletMap, insets: Insets) {
  const { top, bottom } = clampInsets(map, insets)
  return {
    paddingTopLeft: [16, top] as PointTuple,
    paddingBottomRight: [56, bottom + 16] as PointTuple, // 56: the locate button
    maxZoom: 17,
  }
}

/** The part of the map not hidden behind the floating UI or buttons. */
function visibleBounds(map: LeafletMap, insets: Insets) {
  const size = map.getSize()
  const { top, bottom } = clampInsets(map, insets)
  return latLngBounds(
    map.containerPointToLatLng([16, top]),
    map.containerPointToLatLng([size.x - 56, size.y - bottom - 16]),
  )
}

/**
 * Follow mode: when the rider would leave the visible map, re-frame so both
 * they and their stop are on screen. It frames once when following starts,
 * then only moves when needed, so the map isn't constantly sliding.
 */
function KeepInView({
  target,
  insets,
}: {
  target: FollowTarget | null
  insets: Insets
}) {
  const map = useMap()
  const framedRef = useRef(false)

  useEffect(() => {
    if (!target) {
      framedRef.current = false
      return
    }
    const user = latLng(target.user.lat, target.user.lng)
    if (framedRef.current && visibleBounds(map, insets).contains(user)) {
      return
    }
    framedRef.current = true
    const bounds = latLng(target.stop.lat, target.stop.lng)
      .toBounds(Math.max(target.radiusM * 2.5, 500))
      .extend(user)
    map.fitBounds(bounds, {
      ...framePadding(map, insets),
      animate: !reduceMotion(),
    })
  }, [map, target, insets])

  return null
}

/** How long after a focus request the map still re-frames for layout. */
const REFRAME_WINDOW_MS = 1500

/** Frames the stop and its alert circle, clear of the floating UI. */
function MapFocus({
  request,
  insets,
}: {
  request: MapFocusRequest | null
  insets: Insets
}) {
  const map = useMap()
  const lastRef = useRef<{ request: MapFocusRequest; at: number } | null>(null)

  useEffect(() => {
    if (!request) return
    // A new request always moves the map. The overlays changing size (e.g.
    // the stop card appearing right after a search pick) re-frames only a
    // request made a moment ago, never an old one the rider has moved on from.
    const now = Date.now()
    const last = lastRef.current
    if (last?.request === request && now - last.at > REFRAME_WINDOW_MS) return
    if (last?.request !== request) lastRef.current = { request, at: now }
    const { center, radiusM } = request
    const bounds = latLng(center.lat, center.lng).toBounds(
      Math.max(radiusM * 3, 600),
    )
    const options = framePadding(map, insets)
    if (reduceMotion()) map.fitBounds(bounds, options)
    else map.flyToBounds(bounds, { ...options, duration: 0.8 })
  }, [map, request, insets])

  return null
}

function DestinationMarker({
  position,
  onMove,
}: {
  position: LatLng
  onMove: (next: LatLng) => void
}) {
  const eventHandlers = useMemo(
    () => ({
      dragend(event: { target: LeafletMarker }) {
        const { lat, lng } = event.target.getLatLng()
        onMove({ lat, lng })
      },
    }),
    [onMove],
  )

  return (
    <Marker
      position={[position.lat, position.lng]}
      icon={destinationIcon}
      draggable
      autoPan
      title={copy.map.destinationMarker}
      alt={copy.map.destinationMarker}
      eventHandlers={eventHandlers}
    />
  )
}

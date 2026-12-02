import {
  AttributionControl,
  type GeoJSONSource,
  type LngLatBoundsLike,
  Map as MapLibreMap,
  Marker,
  addProtocol,
} from 'maplibre-gl'
import { PMTiles, Protocol } from 'pmtiles'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  FRAME_MAX_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  mapDataUrl,
} from '../../config/map'
import { copy } from '../../content/copy'
import type { TrackingStatus } from '../../features/location/useLocationTracking'
import {
  type Bounds,
  boundsAround,
  boundsContain,
  extendBounds,
} from '../../lib/geo/circle'
import { offsetM } from '../../lib/geo/distance'
import type { LatLng } from '../../lib/geo/types'
import {
  AppMapSource,
  MapData,
  OFFLINE_MAP_KEY,
} from '../../services/native/mapData'
import { appMode } from '../../services/platform'
import type { LocationFix } from '../../services/location/types'
import { createPinElement, createUserDotElement } from './destinationIcon'
import { LocateButton } from './LocateButton'
import {
  ACCURACY_SOURCE,
  MAP_ATTRIBUTION,
  type MapTheme,
  NO_OVERLAYS,
  type Overlays,
  RADIUS_SOURCE,
  buildStyle,
  circleData,
} from './mapStyle'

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

/** Room kept clear on the right for the locate button. */
const LOCATE_COLUMN_PX = 56
const EDGE_PX = 16

// The pmtiles:// protocol: MapLibre reads the map file in small pieces.
let protocolAdded = false
function ensurePmtilesProtocol() {
  if (protocolAdded) return
  const protocol = new Protocol()
  if (appMode === 'app') {
    protocol.add(new PMTiles(new AppMapSource(MapData, mapDataUrl(false))))
  }
  addProtocol('pmtiles', protocol.tile)
  protocolAdded = true
}

/**
 * The app reads the map file built into the APK, so it works offline. The
 * website reads its own copy; local dev reads the website's. See
 * scripts/tiles/README.md.
 */
const TILES_URL =
  appMode === 'app' ? OFFLINE_MAP_KEY : mapDataUrl(import.meta.env.PROD)

const assetsUrl = () =>
  new URL(`${import.meta.env.BASE_URL}map/`, window.location.href).href

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

const reduceMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)')

/** Follows the phone's light/dark setting, like the rest of the UI. */
function useMapTheme(): MapTheme {
  const [theme, setTheme] = useState<MapTheme>(() =>
    darkQuery()?.matches ? 'dark' : 'light',
  )
  useEffect(() => {
    const query = darkQuery()
    if (!query) return
    const update = () => setTheme(query.matches ? 'dark' : 'light')
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return theme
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
  const containerRef = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapLibreMap | null>(null)
  // No WebGL (very old phone or blocked GPU): search and the alarm still
  // work; there's just no map to look at.
  const [unavailable] = useState(() => !hasWebGL())
  const theme = useMapTheme()
  const insets = useMemo(
    () => ({ top: topInsetPx, bottom: bottomInsetPx }),
    [topInsetPx, bottomInsetPx],
  )

  // The circles currently drawn, kept so a theme switch can carry them over.
  const overlaysRef = useRef<Overlays>(NO_OVERLAYS)
  const themeRef = useRef(theme)

  // Latest callbacks, so map listeners added once always call the current ones.
  const onPickRef = useRef(onDestinationChange)
  const onPanRef = useRef(onUserPan)
  useEffect(() => {
    onPickRef.current = onDestinationChange
    onPanRef.current = onUserPan
  })

  // Create the map once.
  useEffect(() => {
    const container = containerRef.current
    if (!container || unavailable) return
    ensurePmtilesProtocol()
    let created: MapLibreMap
    try {
      created = new MapLibreMap({
        container,
        style: buildStyle({
          theme: themeRef.current,
          tilesUrl: TILES_URL,
          assetsUrl: assetsUrl(),
          overlays: overlaysRef.current,
        }),
        center: [DEFAULT_CENTER.lng, DEFAULT_CENTER.lat],
        zoom: DEFAULT_ZOOM,
        minZoom: MIN_ZOOM,
        maxZoom: MAX_ZOOM,
        attributionControl: false,
        // A flat, north-up map: simpler to read at a glance, and lighter on
        // low-end phones.
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        maxPitch: 0,
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        fadeDuration: 0,
        cancelPendingTileRequestsWhileZooming: true,
      })
    } catch (error) {
      console.warn('Map could not start:', error)
      return
    }
    created.touchZoomRotate.disableRotation()
    created.keyboard.disableRotation()
    // The credit shows even before (or without) the map data loading:
    // OpenStreetMap's licence asks for it whenever the map is on screen.
    created.addControl(
      new AttributionControl({
        compact: false,
        customAttribution: MAP_ATTRIBUTION,
      }),
      'bottom-left',
    )
    created.getCanvas().setAttribute('aria-label', copy.map.label)

    // Offline, or the map file is unreachable: say so once, quietly. The
    // map still shows the stop, the circle and the dot.
    let warned = false
    created.on('error', (event) => {
      if (warned) return
      warned = true
      console.warn('Map:', event.error?.message ?? event)
    })
    created.on('click', (event) =>
      onPickRef.current({ lat: event.lngLat.lat, lng: event.lngLat.lng }),
    )
    created.on('dragstart', () => onPanRef.current?.())

    // The trip card grows and shrinks; keep the map filling its box.
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => created.resize())
    observer?.observe(container)

    // Hand the map to the rest of the component once its style is ready
    // (it still loads with no map data, e.g. offline).
    created.once('load', () => setMap(created))
    return () => {
      observer?.disconnect()
      created.remove()
      setMap(null)
    }
  }, [unavailable])

  // Light/dark: swap the basemap style, keeping our circles.
  useEffect(() => {
    if (!map || themeRef.current === theme) return
    themeRef.current = theme
    map.setStyle(
      buildStyle({
        theme,
        tilesUrl: TILES_URL,
        assetsUrl: assetsUrl(),
        overlays: overlaysRef.current,
      }),
    )
  }, [map, theme])

  // The amber alert circle around the stop.
  useEffect(() => {
    if (!map) return
    setOverlay(map, overlaysRef, 'radius', circleData(destination, radiusM))
    updateRadiusReadout(map, destination, radiusM)
    const refresh = () => updateRadiusReadout(map, destination, radiusM)
    map.on('moveend', refresh)
    map.on('resize', refresh)
    return () => {
      map.off('moveend', refresh)
      map.off('resize', refresh)
    }
  }, [map, destination, radiusM])

  // The GPS accuracy halo.
  useEffect(() => {
    if (!map) return
    setOverlay(
      map,
      overlaysRef,
      'accuracy',
      circleData(userFix, userFix?.accuracyM ?? 0),
    )
    map.getContainer().dataset.accuracy = userFix ? '1' : '0'
  }, [map, userFix])

  useDestinationMarker(map, destination, onDestinationChange)
  useUserDot(map, userFix)
  useMapFocus(map, focus, insets)
  useKeepInView(map, follow, insets)

  return (
    <div
      className="relative h-full w-full"
      // Keeps the locate button and attribution above the trip card.
      style={{ '--pp-map-bottom': `${bottomInsetPx}px` } as React.CSSProperties}
    >
      <div
        ref={containerRef}
        data-testid="map"
        className="h-full w-full bg-surface"
      />
      {unavailable && (
        <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-muted">
          {copy.map.unavailable}
        </p>
      )}
      {/* No zoom buttons: pinch (or scroll) to zoom keeps the map clean. */}
      <div className="pp-map-locate absolute right-[10px]">
        <LocateButton status={locateStatus} onClick={onLocate} />
      </div>
    </div>
  )
}

function setOverlay(
  map: MapLibreMap,
  overlaysRef: React.RefObject<Overlays>,
  key: keyof Overlays,
  data: Overlays[keyof Overlays],
) {
  overlaysRef.current = { ...overlaysRef.current, [key]: data }
  const id = key === 'radius' ? RADIUS_SOURCE : ACCURACY_SOURCE
  // Before the style has loaded there's no source yet; the style is built
  // from overlaysRef, and a style load picks the latest data up below.
  const source = map.getSource<GeoJSONSource>(id)
  if (source) source.setData(data)
  else
    map.once('style.load', () =>
      map.getSource<GeoJSONSource>(id)?.setData(overlaysRef.current[key]),
    )
}

/**
 * The circle is drawn on the map's canvas, so tests can't measure it in the
 * page. This puts its on-screen radius on the map element instead.
 */
function updateRadiusReadout(
  map: MapLibreMap,
  center: LatLng | null,
  radiusM: number,
) {
  const el = map.getContainer()
  if (!center) {
    delete el.dataset.radiusPx
    return
  }
  const a = map.project([center.lng, center.lat])
  const edge = offsetM(center, 0, radiusM)
  const b = map.project([edge.lng, edge.lat])
  el.dataset.radiusPx = String(Math.round(Math.hypot(b.x - a.x, b.y - a.y)))
}

function useDestinationMarker(
  map: MapLibreMap | null,
  position: LatLng | null,
  onMove: (next: LatLng) => void,
) {
  const markerRef = useRef<Marker | null>(null)
  const onMoveRef = useRef(onMove)
  useEffect(() => {
    onMoveRef.current = onMove
  })

  useEffect(() => {
    if (!map) return
    const element = createPinElement()
    // A tap on the pin shouldn't also count as a tap on the map.
    element.addEventListener('click', (event) => event.stopPropagation())
    const marker = new Marker({ element, anchor: 'bottom', draggable: true })
    marker.on('dragend', () => {
      const { lat, lng } = marker.getLngLat()
      onMoveRef.current({ lat, lng })
    })
    markerRef.current = marker
    return () => {
      marker.remove()
      markerRef.current = null
    }
  }, [map])

  useEffect(() => {
    const marker = markerRef.current
    if (!map || !marker) return
    if (!position) {
      marker.remove()
      return
    }
    marker.setLngLat([position.lng, position.lat]).addTo(map)
  }, [map, position])
}

function useUserDot(map: MapLibreMap | null, fix: LocationFix | null) {
  const markerRef = useRef<Marker | null>(null)

  useEffect(() => {
    if (!map) return
    const marker = new Marker({ element: createUserDotElement() })
    markerRef.current = marker
    return () => {
      marker.remove()
      markerRef.current = null
    }
  }, [map])

  useEffect(() => {
    const marker = markerRef.current
    if (!map || !marker) return
    if (!fix) {
      marker.remove()
      return
    }
    marker.setLngLat([fix.lng, fix.lat]).addTo(map)
  }, [map, fix])
}

/**
 * The overlays' share of the map, capped so at least a third of its height
 * is left to frame things into (on a short screen they can cover most of it).
 */
function clampInsets(map: MapLibreMap, insets: Insets): Insets {
  const height = map.getContainer().clientHeight
  const room = height * (2 / 3)
  const total = insets.top + insets.bottom
  if (total <= room) return insets
  const scale = room / total
  return { top: insets.top * scale, bottom: insets.bottom * scale }
}

/** Options that frame things clear of the overlays on the map. */
function frameOptions(map: MapLibreMap, insets: Insets) {
  const { top, bottom } = clampInsets(map, insets)
  return {
    padding: {
      top,
      bottom: bottom + EDGE_PX,
      left: EDGE_PX,
      right: LOCATE_COLUMN_PX,
    },
    maxZoom: FRAME_MAX_ZOOM,
  }
}

const toLngLatBounds = (b: Bounds): LngLatBoundsLike => [
  [b.west, b.south],
  [b.east, b.north],
]

/** The part of the map not hidden behind the floating UI or buttons. */
function visibleBounds(map: MapLibreMap, insets: Insets): Bounds {
  const { clientWidth: width, clientHeight: height } = map.getContainer()
  const { top, bottom } = clampInsets(map, insets)
  const nw = map.unproject([EDGE_PX, top])
  const se = map.unproject([
    width - LOCATE_COLUMN_PX,
    height - bottom - EDGE_PX,
  ])
  return { north: nw.lat, west: nw.lng, south: se.lat, east: se.lng }
}

/**
 * Follow mode: when the rider would leave the visible map, re-frame so both
 * they and their stop are on screen. It frames once when following starts,
 * then only moves when needed, so the map isn't constantly sliding.
 */
function useKeepInView(
  map: MapLibreMap | null,
  target: FollowTarget | null,
  insets: Insets,
) {
  const framedRef = useRef(false)

  useEffect(() => {
    if (!map) return
    if (!target) {
      framedRef.current = false
      return
    }
    if (
      framedRef.current &&
      boundsContain(visibleBounds(map, insets), target.user)
    ) {
      return
    }
    framedRef.current = true
    const bounds = extendBounds(
      boundsAround(target.stop, Math.max(target.radiusM * 2.5, 500)),
      target.user,
    )
    map.fitBounds(toLngLatBounds(bounds), {
      ...frameOptions(map, insets),
      animate: !reduceMotion(),
    })
  }, [map, target, insets])
}

/** How long after a focus request the map still re-frames for layout. */
const REFRAME_WINDOW_MS = 1500

/** Frames the stop and its alert circle, clear of the floating UI. */
function useMapFocus(
  map: MapLibreMap | null,
  request: MapFocusRequest | null,
  insets: Insets,
) {
  const lastRef = useRef<{ request: MapFocusRequest; at: number } | null>(null)
  const insetsRef = useRef(insets)
  useEffect(() => {
    insetsRef.current = insets
  })

  useEffect(() => {
    if (!map || !request) return
    // A new request always moves the map. The overlays changing size (e.g.
    // the stop card appearing right after a search pick) re-frames only a
    // request made a moment ago, never an old one the rider has moved on from.
    const now = Date.now()
    const last = lastRef.current
    if (last?.request === request && now - last.at > REFRAME_WINDOW_MS) return
    if (last?.request !== request) lastRef.current = { request, at: now }
    frameStop(map, request, insets)
  }, [map, request, insets])

  // Same for the map itself changing size: picking a search result closes
  // the keyboard, and the map grows back after it has already framed the
  // stop in the short space above the keyboard.
  useEffect(() => {
    if (!map) return
    const onResize = () => {
      const last = lastRef.current
      if (!last || Date.now() - last.at > REFRAME_WINDOW_MS) return
      frameStop(map, last.request, insetsRef.current)
    }
    map.on('resize', onResize)
    return () => {
      map.off('resize', onResize)
    }
  }, [map])
}

function frameStop(map: MapLibreMap, request: MapFocusRequest, insets: Insets) {
  const bounds = boundsAround(
    request.center,
    Math.max(request.radiusM * 3, 600),
  )
  const animate = !reduceMotion()
  map.fitBounds(toLngLatBounds(bounds), {
    ...frameOptions(map, insets),
    animate,
    duration: animate ? 800 : 0,
  })
}

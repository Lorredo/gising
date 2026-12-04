import type { LatLng } from '../lib/geo/types'

/** Roughly the middle of Metro Manila, so the whole region fits on screen. */
export const DEFAULT_CENTER: LatLng = { lat: 14.5794, lng: 121.0359 }
// MapLibre zoom levels are one lower than Leaflet's for the same scale
// (512 px tiles), so these are Leaflet's 12 / 5 / 17 minus one.
export const DEFAULT_ZOOM = 11
export const MIN_ZOOM = 4
/** Vector tiles keep zooming in past the file's zoom 14 (overzoom). */
export const MAX_ZOOM = 18
/** How close the map zooms when framing a stop. */
export const FRAME_MAX_ZOOM = 16

/**
 * The street map: a Protomaps vector-tile file (PMTiles) cut to Mega Manila
 * (NCR, Bulacan, Rizal, Cavite, Laguna) at zoom 0–14. The Android app has it
 * built in (offline, since 1.3.0); the website serves it at /tiles/, which
 * 1.2.0 apps still stream from. They use the website's old address,
 * para-po-alpha.vercel.app: keep it on the Vercel project (it serves the same
 * deployment as gising.vercel.app). How it's made and refreshed:
 * scripts/tiles/README.md (the pinned copy: map-data.json).
 */
export const MAP_DATA_FILE = 'mega-manila.pmtiles'
export const MAP_DATA_HOST = 'https://gising.vercel.app'
export const MAP_COVERAGE = {
  west: 120.55,
  south: 13.95,
  east: 121.65,
  north: 15.2,
} as const

/** Same-origin on the website; absolute (to the website) in the app. */
export function mapDataUrl(sameOrigin: boolean): string {
  const path = `/tiles/${MAP_DATA_FILE}`
  return sameOrigin ? path : `${MAP_DATA_HOST}${path}`
}

/** Whether the street map has detail here (outside it, the map is blank). */
export function inMapCoverage({ lat, lng }: LatLng): boolean {
  const { west, south, east, north } = MAP_COVERAGE
  return lat >= south && lat <= north && lng >= west && lng <= east
}

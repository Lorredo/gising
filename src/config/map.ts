import type { LatLng } from '../lib/geo/types'

/** Roughly the middle of Metro Manila, so the whole region fits at zoom 12. */
export const DEFAULT_CENTER: LatLng = { lat: 14.5794, lng: 121.0359 }
export const DEFAULT_ZOOM = 12
export const MIN_ZOOM = 5

/**
 * The street map: a Protomaps vector-tile file (PMTiles) cut to Mega Manila
 * (NCR, Bulacan, Rizal, Cavite, Laguna) at zoom 0–14. The website serves it
 * at /tiles/; the Android app streams it from the website. How it's made and
 * refreshed: scripts/tiles/README.md (the pinned copy: map-data.json).
 */
export const MAP_DATA_FILE = 'mega-manila.pmtiles'
export const MAP_DATA_HOST = 'https://para-po-alpha.vercel.app'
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

export type TileProvider = {
  url: string
  attribution: string
  maxZoom: number
}

/**
 * OpenStreetMap standard tiles. Fine for a low-traffic portfolio app as long
 * as we show attribution and never bulk-download or prefetch tiles.
 * https://operations.osmfoundation.org/policies/tiles/
 */
export const OSM_TILES: TileProvider = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
}

/**
 * Fallback if OSM ever blocks us or traffic grows: CARTO Voyager.
 * No API key, attribution required.
 */
export const CARTO_VOYAGER_TILES: TileProvider = {
  url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
  maxZoom: 20,
}

export const ACTIVE_TILES: TileProvider = OSM_TILES

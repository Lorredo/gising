import { layers, namedFlavor } from '@protomaps/basemaps'
import type { FeatureCollection, Polygon } from 'geojson'
import type {
  GeoJSONSourceSpecification,
  LayerSpecification,
  StyleSpecification,
} from 'maplibre-gl'
import { circlePolygon } from '../../lib/geo/circle'
import type { LatLng } from '../../lib/geo/types'

export type MapTheme = 'light' | 'dark'

/** Protomaps' built-in greys: they match the monochrome UI natively. */
export const FLAVOR_FOR_THEME = {
  light: 'grayscale',
  dark: 'black',
} as const satisfies Record<MapTheme, string>

export const BASEMAP_SOURCE = 'protomaps'
export const RADIUS_SOURCE = 'para-po-radius'
export const ACCURACY_SOURCE = 'para-po-accuracy'

export const MAP_ATTRIBUTION =
  '<a href="https://protomaps.com">Protomaps</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

/** The alert zone, in the accent colour (see the tokens in index.css). */
const ACCENT = '#FFB703'
const GPS_BLUE = '#1A73E8'

type Polygons = FeatureCollection<Polygon>

/** A circle in metres, as GeoJSON (empty when there's nothing to draw). */
export function circleData(center: LatLng | null, radiusM: number): Polygons {
  if (!center || !(radiusM > 0))
    return { type: 'FeatureCollection', features: [] }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [
            circlePolygon(center, radiusM).map((p) => [p.lng, p.lat]),
          ],
        },
      },
    ],
  }
}

export type Overlays = {
  radius: Polygons
  accuracy: Polygons
}

export const NO_OVERLAYS: Overlays = {
  radius: circleData(null, 0),
  accuracy: circleData(null, 0),
}

type StyleOptions = {
  theme: MapTheme
  /** Where the PMTiles file is (same-origin path or absolute URL). */
  tilesUrl: string
  /** Absolute URL of the folder with fonts/ and sprites/ (ends in "/"). */
  assetsUrl: string
  overlays: Overlays
}

/**
 * The whole map style: the Protomaps basemap in greys (or black in dark
 * mode), English labels, our self-hosted fonts and icons, and our own layers
 * on top: the GPS accuracy halo and the amber alert circle.
 */
export function buildStyle({
  theme,
  tilesUrl,
  assetsUrl,
  overlays,
}: StyleOptions): StyleSpecification {
  const name = FLAVOR_FOR_THEME[theme]
  const flavor = namedFlavor(name)
  const basemap = layers(BASEMAP_SOURCE, flavor, { lang: 'en' }).map(
    (layer): LayerSpecification =>
      // Outside the area the file covers (or offline) there are no tiles,
      // only the background: make that read as blank land, not as sea.
      layer.type === 'background'
        ? { ...layer, paint: { 'background-color': flavor.earth } }
        : (layer as LayerSpecification),
  )
  const geojson = (data: Polygons): GeoJSONSourceSpecification => ({
    type: 'geojson',
    data,
  })

  return {
    version: 8,
    glyphs: `${assetsUrl}fonts/{fontstack}/{range}.pbf`,
    sprite: `${assetsUrl}sprites/${name}`,
    sources: {
      [BASEMAP_SOURCE]: {
        type: 'vector',
        url: `pmtiles://${tilesUrl}`,
        attribution: MAP_ATTRIBUTION,
      },
      [ACCURACY_SOURCE]: geojson(overlays.accuracy),
      [RADIUS_SOURCE]: geojson(overlays.radius),
    },
    layers: [
      ...basemap,
      {
        id: 'para-po-accuracy-fill',
        type: 'fill',
        source: ACCURACY_SOURCE,
        paint: { 'fill-color': GPS_BLUE, 'fill-opacity': 0.12 },
      },
      {
        id: 'para-po-accuracy-line',
        type: 'line',
        source: ACCURACY_SOURCE,
        paint: { 'line-color': GPS_BLUE, 'line-opacity': 0.4, 'line-width': 1 },
      },
      {
        id: 'para-po-radius-fill',
        type: 'fill',
        source: RADIUS_SOURCE,
        paint: { 'fill-color': ACCENT, 'fill-opacity': 0.2 },
      },
      {
        id: 'para-po-radius-line',
        type: 'line',
        source: RADIUS_SOURCE,
        paint: { 'line-color': ACCENT, 'line-width': 2.5 },
      },
    ],
  }
}

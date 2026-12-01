import { describe, expect, it } from 'vitest'
import { haversineM } from '../../lib/geo/distance'
import {
  ACCURACY_SOURCE,
  BASEMAP_SOURCE,
  NO_OVERLAYS,
  RADIUS_SOURCE,
  buildStyle,
  circleData,
} from './mapStyle'

const ayala = { lat: 14.5492, lng: 121.0279 }
const options = {
  tilesUrl: '/tiles/mega-manila.pmtiles',
  assetsUrl: 'https://localhost/map/',
  overlays: NO_OVERLAYS,
}

describe('buildStyle', () => {
  it('uses Protomaps’ grayscale style in light mode and black in dark mode', () => {
    expect(buildStyle({ ...options, theme: 'light' }).sprite).toBe(
      'https://localhost/map/sprites/grayscale',
    )
    expect(buildStyle({ ...options, theme: 'dark' }).sprite).toBe(
      'https://localhost/map/sprites/black',
    )
  })

  it('reads the map file through the pmtiles protocol and credits OSM', () => {
    const source = buildStyle({ ...options, theme: 'light' }).sources[
      BASEMAP_SOURCE
    ]
    expect(source).toMatchObject({
      type: 'vector',
      url: 'pmtiles:///tiles/mega-manila.pmtiles',
    })
    expect(JSON.stringify(source)).toMatch(/OpenStreetMap/)
  })

  it('loads fonts from our own copy', () => {
    expect(buildStyle({ ...options, theme: 'light' }).glyphs).toBe(
      'https://localhost/map/fonts/{fontstack}/{range}.pbf',
    )
  })

  it('draws the alert circle on top of everything, above the GPS halo', () => {
    const ids = buildStyle({ ...options, theme: 'light' }).layers.map(
      (l) => l.id,
    )
    expect(ids.slice(-4)).toEqual([
      'para-po-accuracy-fill',
      'para-po-accuracy-line',
      'para-po-radius-fill',
      'para-po-radius-line',
    ])
    expect(ids.length).toBeGreaterThan(20) // the basemap underneath
  })

  it('carries the current circles, so a theme switch keeps them', () => {
    const radius = circleData(ayala, 500)
    const style = buildStyle({
      ...options,
      theme: 'dark',
      overlays: { radius, accuracy: NO_OVERLAYS.accuracy },
    })
    expect(style.sources[RADIUS_SOURCE]).toEqual({
      type: 'geojson',
      data: radius,
    })
    expect(style.sources[ACCURACY_SOURCE]).toEqual({
      type: 'geojson',
      data: NO_OVERLAYS.accuracy,
    })
  })

  it('makes the no-tiles background read as land, not sea', () => {
    const background = buildStyle({ ...options, theme: 'light' }).layers[0]
    expect(background.type).toBe('background')
    expect(background).toMatchObject({
      paint: { 'background-color': '#cccccc' },
    })
  })
})

describe('circleData', () => {
  it('is empty with no centre or no radius', () => {
    expect(circleData(null, 300).features).toHaveLength(0)
    expect(circleData(ayala, 0).features).toHaveLength(0)
  })

  it('is a closed polygon the radius away, in [lng, lat] order', () => {
    const [feature] = circleData(ayala, 300).features
    const ring = feature.geometry.coordinates[0]
    expect(ring[0]).toEqual(ring.at(-1))
    for (const [lng, lat] of ring) {
      expect(haversineM(ayala, { lat, lng })).toBeCloseTo(300, 0)
    }
  })
})

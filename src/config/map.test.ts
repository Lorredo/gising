import { describe, expect, it } from 'vitest'
import mapData from '../../scripts/tiles/map-data.json'
import { MAP_COVERAGE, MAP_DATA_FILE, inMapCoverage, mapDataUrl } from './map'

describe('map data config', () => {
  it('agrees with the build on the file and the area it covers', () => {
    expect(MAP_DATA_FILE).toBe(mapData.file)
    const { west, south, east, north } = MAP_COVERAGE
    expect([west, south, east, north]).toEqual(mapData.bbox)
  })

  it('the website reads its own copy; the app reads the website’s', () => {
    expect(mapDataUrl(true)).toBe('/tiles/mega-manila.pmtiles')
    expect(mapDataUrl(false)).toBe(
      'https://para-po-alpha.vercel.app/tiles/mega-manila.pmtiles',
    )
  })

  it.each([
    ['Ayala Station, Makati', { lat: 14.5491, lng: 121.028 }, true],
    ['Malolos, Bulacan', { lat: 14.8433, lng: 120.8114 }, true],
    ['Calamba, Laguna', { lat: 14.2117, lng: 121.1653 }, true],
    ['Cebu City', { lat: 10.3157, lng: 123.8854 }, false],
    ['Baguio', { lat: 16.4023, lng: 120.596 }, false],
  ])('%s is in the street map: %s', (_, point, expected) => {
    expect(inMapCoverage(point)).toBe(expected)
  })
})

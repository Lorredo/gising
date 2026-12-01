import { describe, expect, it } from 'vitest'
import {
  boundsAround,
  boundsContain,
  circlePolygon,
  extendBounds,
} from './circle'
import { haversineM } from './distance'

const ayala = { lat: 14.5492, lng: 121.0279 }

describe('circlePolygon', () => {
  it('puts every point the radius away from the centre', () => {
    for (const point of circlePolygon(ayala, 300)) {
      expect(haversineM(ayala, point)).toBeCloseTo(300, 0)
    }
  })

  it('is a closed ring of steps + 1 points', () => {
    const ring = circlePolygon(ayala, 500, 16)
    expect(ring).toHaveLength(17)
    expect(ring.at(-1)).toEqual(ring[0])
  })

  it('starts due north and goes round clockwise (north, east, south, west)', () => {
    const [north, east, south, west] = circlePolygon(ayala, 1000, 4)
    expect(north.lat).toBeGreaterThan(ayala.lat)
    expect(east.lng).toBeGreaterThan(ayala.lng)
    expect(south.lat).toBeLessThan(ayala.lat)
    expect(west.lng).toBeLessThan(ayala.lng)
  })
})

describe('boundsAround', () => {
  it('is a box sizeM across, centred on the point', () => {
    const b = boundsAround(ayala, 600)
    const width = haversineM(
      { lat: ayala.lat, lng: b.west },
      { lat: ayala.lat, lng: b.east },
    )
    const height = haversineM(
      { lat: b.south, lng: ayala.lng },
      { lat: b.north, lng: ayala.lng },
    )
    expect(width).toBeCloseTo(600, 0)
    expect(height).toBeCloseTo(600, 0)
    expect((b.south + b.north) / 2).toBeCloseTo(ayala.lat, 9)
    expect((b.west + b.east) / 2).toBeCloseTo(ayala.lng, 9)
  })
})

describe('extendBounds and boundsContain', () => {
  const box = boundsAround(ayala, 1000)
  const cubao = { lat: 14.6193, lng: 121.051 }

  it('contains its centre and edges, not a point outside', () => {
    expect(boundsContain(box, ayala)).toBe(true)
    expect(boundsContain(box, { lat: box.north, lng: box.east })).toBe(true)
    expect(boundsContain(box, cubao)).toBe(false)
  })

  it('grows to take in a point outside', () => {
    const grown = extendBounds(box, cubao)
    expect(boundsContain(grown, cubao)).toBe(true)
    expect(boundsContain(grown, ayala)).toBe(true)
    expect(grown.south).toBe(box.south)
    expect(grown.west).toBe(box.west)
  })

  it('stays the same for a point already inside', () => {
    expect(extendBounds(box, ayala)).toEqual(box)
  })
})

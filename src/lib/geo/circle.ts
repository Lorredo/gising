import { offsetM } from './distance'
import type { LatLng } from './types'

/** A lat/lng box: south-west and north-east corners. */
export type Bounds = {
  south: number
  west: number
  north: number
  east: number
}

/**
 * A circle of `radiusM` metres around `center`, as a closed ring of points
 * (the first point repeated at the end) for drawing on a map that has no
 * "circle in metres" shape of its own.
 */
export function circlePolygon(
  center: LatLng,
  radiusM: number,
  steps = 64,
): LatLng[] {
  const ring: LatLng[] = []
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * 2 * Math.PI
    ring.push(
      offsetM(center, radiusM * Math.cos(angle), radiusM * Math.sin(angle)),
    )
  }
  ring.push(ring[0])
  return ring
}

/** A square box `sizeM` metres across, centred on `center`. */
export function boundsAround(center: LatLng, sizeM: number): Bounds {
  const half = sizeM / 2
  const sw = offsetM(center, -half, -half)
  const ne = offsetM(center, half, half)
  return { south: sw.lat, west: sw.lng, north: ne.lat, east: ne.lng }
}

/** The smallest box holding `bounds` and `point`. */
export function extendBounds(bounds: Bounds, point: LatLng): Bounds {
  return {
    south: Math.min(bounds.south, point.lat),
    west: Math.min(bounds.west, point.lng),
    north: Math.max(bounds.north, point.lat),
    east: Math.max(bounds.east, point.lng),
  }
}

/** Whether `point` is inside `bounds` (edges included). */
export function boundsContain(bounds: Bounds, point: LatLng): boolean {
  return (
    point.lat >= bounds.south &&
    point.lat <= bounds.north &&
    point.lng >= bounds.west &&
    point.lng <= bounds.east
  )
}

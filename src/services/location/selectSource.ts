import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation'
import { type AppMode, appMode } from '../platform'
import { createNativeProvider, withKeepAlive } from './nativeProvider'
import { DEFAULT_SIM_ROUTE, SIM_ROUTES, type SimRoute } from './simRoutes'
import {
  createSimulatedProvider,
  type SimController,
} from './simulatedProvider'
import type { LocationProvider } from './types'

export type LocationSource = {
  provider: LocationProvider
  /** Present only for a simulated ride. */
  sim?: { controller: SimController; route: SimRoute }
}

type SourceOptions = {
  mode?: AppMode
  /** Injected in tests. */
  plugin?: BackgroundGeolocationPlugin
}

/** The preview plays the demo ride at 10× so it rings in about a minute. */
export const PREVIEW_SPEED = 10

/**
 * In the app: real GPS from a background (foreground-service) watcher. With
 * `?sim` (or `?sim=edsa`) it replays a demo ride instead, and `&speed=10`
 * sets the starting playback rate; the foreground service still runs, so a
 * demo ride keeps going with the screen locked, like a real trip.
 *
 * In the browser preview there is no real GPS: it's always the demo ride.
 */
export function selectLocationSource(
  search: string,
  { mode = appMode, plugin }: SourceOptions = {},
): LocationSource {
  const params = new URLSearchParams(search)
  const app = mode === 'app'
  if (app && !params.has('sim')) {
    return { provider: createNativeProvider(plugin) }
  }

  const route = SIM_ROUTES[params.get('sim') ?? ''] ?? DEFAULT_SIM_ROUTE
  const rate = Number(params.get('speed') ?? (app ? '1' : PREVIEW_SPEED))
  const sim = createSimulatedProvider(route, { rate })
  return {
    provider: app ? withKeepAlive(sim, plugin) : sim,
    sim: { controller: sim.controller, route },
  }
}

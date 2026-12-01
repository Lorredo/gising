import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation'
import { isNative } from '../platform'
import { createBrowserProvider } from './browserProvider'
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
  /** Running inside the Android app. */
  native?: boolean
  /** Injected in tests. */
  plugin?: BackgroundGeolocationPlugin
}

/**
 * Real GPS by default: the browser's on the web, a background foreground
 * service in the Android app. `?sim` (or `?sim=edsa`) replays a demo ride
 * instead; `&speed=10` sets the starting playback rate. In the Android app a
 * demo ride still runs the foreground service, so it keeps going with the
 * screen locked, exactly like a real trip.
 */
export function selectLocationSource(
  search: string,
  { native = isNative, plugin }: SourceOptions = {},
): LocationSource {
  const params = new URLSearchParams(search)
  if (!params.has('sim')) {
    return {
      provider: native ? createNativeProvider(plugin) : createBrowserProvider(),
    }
  }

  const route = SIM_ROUTES[params.get('sim') ?? ''] ?? DEFAULT_SIM_ROUTE
  const rate = Number(params.get('speed') ?? '1')
  const sim = createSimulatedProvider(route, { rate })
  return {
    provider: native ? withKeepAlive(sim, plugin) : sim,
    sim: { controller: sim.controller, route },
  }
}

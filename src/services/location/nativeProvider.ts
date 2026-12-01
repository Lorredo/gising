import type {
  BackgroundGeolocationPlugin,
  CallbackError,
  Location,
} from '@capacitor-community/background-geolocation'
import { registerPlugin } from '@capacitor/core'
import type {
  LocationErrorKind,
  LocationFix,
  LocationListener,
  LocationProvider,
} from './types'

/**
 * Android: GPS from a location foreground service, so readings keep coming
 * with the screen off or while using other apps. Android shows a persistent
 * notification while it runs; that's what keeps Para Po alive.
 */

export const BackgroundGeolocation =
  registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation')

export const NOTIFICATION = {
  title: 'Para Po is watching for your stop',
  message: "It will ring when you're close. Don't swipe Para Po away.",
}

export function toFix(location: Location): LocationFix {
  return {
    lat: location.latitude,
    lng: location.longitude,
    accuracyM: location.accuracy,
    timestamp: location.time ?? Date.now(),
    speedMps:
      typeof location.speed === 'number' && Number.isFinite(location.speed)
        ? location.speed
        : null,
  }
}

export function toErrorKind(error: CallbackError): LocationErrorKind {
  return error.code === 'NOT_AUTHORIZED' ? 'permission-denied' : 'unavailable'
}

/** Starts a background watcher; returns a function that removes it. */
function watch(
  plugin: BackgroundGeolocationPlugin,
  listener: LocationListener,
): () => void {
  let stopped = false
  let watcherId: string | null = null

  plugin
    .addWatcher(
      {
        backgroundTitle: NOTIFICATION.title,
        backgroundMessage: NOTIFICATION.message,
        requestPermissions: true,
        // Only fresh fixes: the geofence also rejects stale ones.
        stale: false,
        distanceFilter: 0,
      },
      (location, error) => {
        if (stopped) return
        if (error) listener.onError(toErrorKind(error))
        else if (location) listener.onFix(toFix(location))
      },
    )
    .then((id) => {
      if (stopped) void plugin.removeWatcher({ id })
      else watcherId = id
    })
    .catch(() => {
      if (!stopped) listener.onError('unavailable')
    })

  return () => {
    stopped = true
    if (watcherId) void plugin.removeWatcher({ id: watcherId })
  }
}

export function createNativeProvider(
  plugin: BackgroundGeolocationPlugin = BackgroundGeolocation,
): LocationProvider {
  return {
    kind: 'native',
    start: (listener) => watch(plugin, listener),
  }
}

/**
 * Keeps the foreground service (and so the app) alive while another provider
 * supplies the readings: the demo ride uses this to keep running with the
 * screen locked, which is how screen-off behaviour is tested without travel.
 */
export function withKeepAlive(
  provider: LocationProvider,
  plugin: BackgroundGeolocationPlugin = BackgroundGeolocation,
): LocationProvider {
  return {
    kind: provider.kind,
    start(listener) {
      const stopKeepAlive = watch(plugin, { onFix() {}, onError() {} })
      const stop = provider.start(listener)
      return () => {
        stop()
        stopKeepAlive()
      }
    },
  }
}

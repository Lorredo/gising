import type {
  BackgroundGeolocationPlugin,
  CallbackError,
  Location,
} from '@capacitor-community/background-geolocation'
import { describe, expect, it, vi } from 'vitest'
import {
  createNativeProvider,
  NOTIFICATION,
  toFix,
  withKeepAlive,
} from './nativeProvider'
import type { LocationErrorKind, LocationFix, LocationProvider } from './types'

type Callback = (location?: Location, error?: CallbackError) => void

function fakePlugin() {
  const callbacks: Callback[] = []
  let next = 0
  const plugin = {
    addWatcher: vi.fn(async (_options: unknown, callback: Callback) => {
      callbacks.push(callback)
      return `w${next++}`
    }),
    removeWatcher: vi.fn(async () => {}),
    openSettings: vi.fn(async () => {}),
  }
  return {
    plugin: plugin as unknown as BackgroundGeolocationPlugin,
    mocks: plugin,
    callbacks,
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const LOCATION: Location = {
  latitude: 14.5492,
  longitude: 121.0279,
  accuracy: 9,
  altitude: null,
  altitudeAccuracy: null,
  simulated: false,
  bearing: null,
  speed: 11.2,
  time: 1_764_000_000_000,
}

function collect() {
  const fixes: LocationFix[] = []
  const errors: LocationErrorKind[] = []
  return {
    fixes,
    errors,
    listener: {
      onFix: (fix: LocationFix) => fixes.push(fix),
      onError: (kind: LocationErrorKind) => errors.push(kind),
    },
  }
}

describe('toFix', () => {
  it('maps a plugin location to a fix', () => {
    expect(toFix(LOCATION)).toEqual({
      lat: 14.5492,
      lng: 121.0279,
      accuracyM: 9,
      timestamp: 1_764_000_000_000,
      speedMps: 11.2,
    })
  })

  it('fills in a missing time and speed', () => {
    const fix = toFix({ ...LOCATION, time: null, speed: null })
    expect(fix.timestamp).toBeGreaterThan(0)
    expect(fix.speedMps).toBeNull()
  })
})

describe('createNativeProvider', () => {
  it('starts a background watcher with the trip notification', async () => {
    const { plugin, mocks, callbacks } = fakePlugin()
    const out = collect()
    createNativeProvider(plugin).start(out.listener)
    expect(mocks.addWatcher).toHaveBeenCalledWith(
      {
        backgroundTitle: NOTIFICATION.title,
        backgroundMessage: NOTIFICATION.message,
        requestPermissions: true,
        stale: false,
        distanceFilter: 0,
      },
      expect.any(Function),
    )
    callbacks[0]!(LOCATION)
    expect(out.fixes).toHaveLength(1)
  })

  it('maps errors: not authorised is "blocked", anything else is a lost signal', () => {
    const { plugin, callbacks } = fakePlugin()
    const out = collect()
    createNativeProvider(plugin).start(out.listener)
    callbacks[0]!(
      undefined,
      Object.assign(new Error('no'), { code: 'NOT_AUTHORIZED' }),
    )
    callbacks[0]!(
      undefined,
      Object.assign(new Error('gps off'), { code: 'OTHER' }),
    )
    expect(out.errors).toEqual(['permission-denied', 'unavailable'])
  })

  it('removes the watcher when stopped, and ignores late callbacks', async () => {
    const { plugin, mocks, callbacks } = fakePlugin()
    const out = collect()
    const stop = createNativeProvider(plugin).start(out.listener)
    await flush()
    stop()
    expect(mocks.removeWatcher).toHaveBeenCalledWith({ id: 'w0' })
    callbacks[0]!(LOCATION)
    expect(out.fixes).toEqual([])
  })

  it('removes a watcher that only finishes starting after stop', async () => {
    const { plugin, mocks } = fakePlugin()
    const stop = createNativeProvider(plugin).start(collect().listener)
    stop() // before addWatcher has resolved
    await flush()
    expect(mocks.removeWatcher).toHaveBeenCalledWith({ id: 'w0' })
  })

  it('reports a watcher that fails to start as unavailable', async () => {
    const { plugin, mocks } = fakePlugin()
    mocks.addWatcher.mockRejectedValueOnce(new Error('service failed'))
    const out = collect()
    createNativeProvider(plugin).start(out.listener)
    await flush()
    expect(out.errors).toEqual(['unavailable'])
  })
})

describe('withKeepAlive', () => {
  it('runs the foreground service alongside another provider, ignoring its fixes', async () => {
    const { plugin, mocks, callbacks } = fakePlugin()
    const inner = vi.fn(() => vi.fn())
    const provider: LocationProvider = { kind: 'simulated', start: inner }
    const out = collect()
    const stop = withKeepAlive(provider, plugin).start(out.listener)

    expect(inner).toHaveBeenCalledWith(out.listener)
    expect(mocks.addWatcher).toHaveBeenCalledTimes(1)
    callbacks[0]!(LOCATION) // the real GPS: not used during a demo ride
    expect(out.fixes).toEqual([])

    await flush()
    stop()
    expect(inner.mock.results[0]!.value).toHaveBeenCalled()
    expect(mocks.removeWatcher).toHaveBeenCalledWith({ id: 'w0' })
  })

  it('keeps the inner provider kind', () => {
    const { plugin } = fakePlugin()
    expect(
      withKeepAlive({ kind: 'simulated', start: () => () => {} }, plugin).kind,
    ).toBe('simulated')
  })
})

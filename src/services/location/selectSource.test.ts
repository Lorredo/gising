import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation'
import { describe, expect, it, vi } from 'vitest'
import { selectLocationSource } from './selectSource'

describe('selectLocationSource', () => {
  it('uses real GPS by default', () => {
    const source = selectLocationSource('')
    expect(source.provider.kind).toBe('browser')
    expect(source.sim).toBeUndefined()
  })

  it('uses the simulated ride with ?sim', () => {
    const source = selectLocationSource('?sim')
    expect(source.provider.kind).toBe('simulated')
    expect(source.sim?.route.id).toBe('edsa')
    expect(source.sim?.controller.getState().rate).toBe(1)
  })

  it('reads the route and speed', () => {
    const source = selectLocationSource('?sim=edsa&speed=10')
    expect(source.sim?.controller.getState().rate).toBe(10)
  })

  it('falls back to the default route for unknown names', () => {
    expect(selectLocationSource('?sim=nowhere').sim?.route.id).toBe('edsa')
  })

  describe('in the Android app', () => {
    const plugin = {
      addWatcher: vi.fn(async () => 'w0'),
      removeWatcher: vi.fn(async () => {}),
      openSettings: vi.fn(async () => {}),
    } as unknown as BackgroundGeolocationPlugin

    it('uses the background (foreground-service) provider', () => {
      expect(
        selectLocationSource('', { native: true, plugin }).provider.kind,
      ).toBe('native')
    })

    it('keeps the foreground service running during a demo ride', () => {
      vi.useFakeTimers()
      try {
        const source = selectLocationSource('?sim', { native: true, plugin })
        expect(source.provider.kind).toBe('simulated')
        expect(source.sim?.route.id).toBe('edsa')
        const stop = source.provider.start({ onFix() {}, onError() {} })
        expect(plugin.addWatcher).toHaveBeenCalled()
        stop()
      } finally {
        vi.useRealTimers()
      }
    })
  })
})

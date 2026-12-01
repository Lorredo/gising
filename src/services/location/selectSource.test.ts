import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation'
import { describe, expect, it, vi } from 'vitest'
import { PREVIEW_SPEED, selectLocationSource } from './selectSource'

describe('selectLocationSource', () => {
  describe('in the browser preview', () => {
    it('always plays the demo ride, at preview speed', () => {
      const source = selectLocationSource('', { mode: 'preview' })
      expect(source.provider.kind).toBe('simulated')
      expect(source.sim?.route.id).toBe('edsa')
      expect(source.sim?.controller.getState().rate).toBe(PREVIEW_SPEED)
    })

    it('reads the route and speed', () => {
      const source = selectLocationSource('?sim=edsa&speed=50', {
        mode: 'preview',
      })
      expect(source.sim?.controller.getState().rate).toBe(50)
    })

    it('falls back to the default route for unknown names', () => {
      expect(
        selectLocationSource('?sim=nowhere', { mode: 'preview' }).sim?.route.id,
      ).toBe('edsa')
    })
  })

  describe('in the Android app', () => {
    const plugin = {
      addWatcher: vi.fn(async () => 'w0'),
      removeWatcher: vi.fn(async () => {}),
      openSettings: vi.fn(async () => {}),
    } as unknown as BackgroundGeolocationPlugin

    it('uses the background (foreground-service) provider', () => {
      const source = selectLocationSource('', { mode: 'app', plugin })
      expect(source.provider.kind).toBe('native')
      expect(source.sim).toBeUndefined()
    })

    it('plays a demo ride with ?sim, at normal speed by default', () => {
      const source = selectLocationSource('?sim', { mode: 'app', plugin })
      expect(source.provider.kind).toBe('simulated')
      expect(source.sim?.controller.getState().rate).toBe(1)
    })

    it('keeps the foreground service running during a demo ride', () => {
      vi.useFakeTimers()
      try {
        const source = selectLocationSource('?sim', { mode: 'app', plugin })
        const stop = source.provider.start({ onFix() {}, onError() {} })
        expect(plugin.addWatcher).toHaveBeenCalled()
        stop()
      } finally {
        vi.useRealTimers()
      }
    })
  })
})

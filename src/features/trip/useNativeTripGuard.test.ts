import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { copy } from '../../content/copy'
import { createFakeNativeApi } from '../../test/fakeNativeApi'
import type { Destination } from './types'
import { useNativeTripGuard } from './useNativeTripGuard'

const STOP: Destination = { lat: 14.5547, lng: 121.0244 }

type Props = Parameters<typeof useNativeTripGuard>[0]

function setup(overrides: Partial<Props> = {}) {
  const api = createFakeNativeApi()
  const onRing = vi.fn()
  const initialProps: Props = {
    nativeApi: api,
    enabled: true,
    active: false,
    destination: STOP,
    radiusM: 500,
    ringtoneId: 'jeepney',
    onRing,
    ...overrides,
  }
  const hook = renderHook((props: Props) => useNativeTripGuard(props), {
    initialProps,
  })
  const rerender = (changes: Partial<Props>) =>
    hook.rerender({ ...initialProps, ...changes })
  return { api, onRing, hook, rerender }
}

const flush = () => act(() => Promise.resolve())

describe('useNativeTripGuard', () => {
  it('arms the native stop check when a real trip starts, with the alarm text', () => {
    const { api, rerender } = setup()
    expect(api.armTrip).not.toHaveBeenCalled()
    rerender({ active: true })
    expect(api.armTrip).toHaveBeenCalledWith({
      lat: STOP.lat,
      lng: STOP.lng,
      radiusM: 500,
      ringtone: 'jeepney',
      title: copy.alarm.title,
      body: copy.alarm.body.arrived,
    })
  })

  it('disarms when the trip ends', () => {
    const { api, rerender } = setup({ active: true })
    rerender({ active: false })
    expect(api.disarmTrip).toHaveBeenCalledTimes(1)
  })

  it('re-arms when the stop or the radius changes mid-trip', () => {
    const { api, rerender } = setup({ active: true })
    rerender({ active: true, destination: { lat: 14.6, lng: 121.0 } })
    expect(api.disarmTrip).toHaveBeenCalledTimes(1)
    expect(api.armTrip).toHaveBeenLastCalledWith(
      expect.objectContaining({ lat: 14.6, lng: 121.0 }),
    )
    rerender({
      active: true,
      destination: { lat: 14.6, lng: 121.0 },
      radiusM: 1000,
    })
    expect(api.armTrip).toHaveBeenLastCalledWith(
      expect.objectContaining({ radiusM: 1000 }),
    )
  })

  it('never arms a demo ride', () => {
    const { api, rerender } = setup({ enabled: false })
    rerender({ enabled: false, active: true })
    expect(api.armTrip).not.toHaveBeenCalled()
    expect(api.addListener).not.toHaveBeenCalled()
  })

  it('does nothing in the browser preview', () => {
    const { hook } = setup({ nativeApi: undefined, active: true })
    expect(hook.result.current).toBeUndefined()
  })

  it('disarms when the app closes mid-trip', () => {
    const { api, hook } = setup({ active: true })
    hook.unmount()
    expect(api.disarmTrip).toHaveBeenCalledTimes(1)
  })

  it('shows the alarm when the native check rings', async () => {
    const { api, onRing } = setup({ active: true })
    await flush()
    api.fireTripAlarm()
    expect(onRing).toHaveBeenCalledTimes(1)
  })

  it('stops listening when unmounted', async () => {
    const { api, onRing, hook } = setup({ active: true })
    await flush()
    hook.unmount()
    await flush()
    api.fireTripAlarm()
    expect(onRing).not.toHaveBeenCalled()
  })

  it('removes a listener that arrives after unmounting', async () => {
    const { api, onRing, hook } = setup({ active: true })
    hook.unmount()
    await flush()
    api.fireTripAlarm()
    expect(onRing).not.toHaveBeenCalled()
  })

  it('ignores a failing plugin', async () => {
    const api = createFakeNativeApi()
    api.armTrip.mockRejectedValue(new Error('no'))
    api.disarmTrip.mockRejectedValue(new Error('no'))
    api.addListener.mockRejectedValue(new Error('no'))
    const { hook } = setup({ nativeApi: api, active: true })
    await flush()
    hook.unmount()
    await flush()
    expect(api.disarmTrip).toHaveBeenCalled()
  })
})

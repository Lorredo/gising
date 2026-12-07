import type { PluginListenerHandle } from '@capacitor/core'
import { useEffect, useRef } from 'react'
import { copy } from '../../content/copy'
import type { ParaPoPlugin } from '../../services/native/paraPo'
import type { Destination } from './types'

type Options = {
  /** Gising's Android plugin; absent in the preview. */
  nativeApi: ParaPoPlugin | undefined
  /** Only a real trip: demo readings never reach the native check. */
  enabled: boolean
  active: boolean
  destination: Destination | null
  radiusM: number
  ringtoneId: string
  /** The native check rang: show the alarm screen. */
  onRing: () => void
}

/**
 * Android, screen off: the phone deep-sleeps between GPS readings, and the
 * geofence in this WebView may not run in time. While a real trip is on, the
 * native plugin keeps the CPU awake and checks the same readings itself,
 * ringing the alarm if the rider reaches the stop first.
 */
export function useNativeTripGuard({
  nativeApi,
  enabled,
  active,
  destination,
  radiusM,
  ringtoneId,
  onRing,
}: Options) {
  const lat = destination?.lat
  const lng = destination?.lng
  const armed = Boolean(nativeApi && enabled && active)

  useEffect(() => {
    if (!armed || !nativeApi || lat === undefined || lng === undefined) return
    void nativeApi
      .armTrip({
        lat,
        lng,
        radiusM,
        ringtone: ringtoneId,
        title: copy.alarm.title,
        body: copy.alarm.body.arrived,
      })
      .catch(() => {})
    return () => {
      void nativeApi.disarmTrip().catch(() => {})
    }
  }, [armed, nativeApi, lat, lng, radiusM, ringtoneId])

  const onRingRef = useRef(onRing)
  useEffect(() => {
    onRingRef.current = onRing
  }, [onRing])

  useEffect(() => {
    if (!nativeApi || !enabled) return
    let removed = false
    let handle: PluginListenerHandle | null = null
    nativeApi
      .addListener('tripAlarm', () => onRingRef.current())
      .then((h) => {
        if (removed) void h.remove()
        else handle = h
      })
      .catch(() => {})
    return () => {
      removed = true
      void handle?.remove()
    }
  }, [nativeApi, enabled])
}

import { type PluginListenerHandle, registerPlugin } from '@capacitor/core'

/** Gising's own Android plugin (android/app/.../ParaPoPlugin.java). */
export type NativeStatus = {
  notificationsGranted: boolean
  /** Battery set to "Unrestricted" for Gising. */
  batteryUnrestricted: boolean
  /** Android 14+: may show the alarm full screen over the lock screen. */
  fullScreenIntentAllowed: boolean
  /** The APK has the street map built in (see MapDataPlugin.java). */
  offlineMap: boolean
  sdk: number
  release: string
  manufacturer: string
  model: string
}

export type NativeAlarmOptions = {
  ringtone: string
  title: string
  body: string
  /** Build up from 55% to full volume over 8 s. */
  crescendo: boolean
}

/** A real trip, for the native stop check (see armTrip). */
export type NativeTripOptions = {
  lat: number
  lng: number
  radiusM: number
  ringtone: string
  title: string
  body: string
}

export type ParaPoPlugin = {
  requestNotifications(): Promise<{ granted: boolean }>
  /** Rings at alarm volume, vibrates, and wakes the screen over the lock screen. */
  startAlarm(options: NativeAlarmOptions): Promise<void>
  stopAlarm(): Promise<void>
  status(): Promise<NativeStatus>
  openAppSettings(): Promise<void>
  /** Android 14+: the switch that lets the alarm wake the screen. */
  openFullScreenIntentSettings(): Promise<void>
  /**
   * Watches for the stop natively and keeps the CPU awake during a trip, so
   * the alarm rings with the screen off even if the WebView is asleep.
   * Calling it again replaces the previous trip.
   */
  armTrip(options: NativeTripOptions): Promise<void>
  /** The trip ended or the stop moved. */
  disarmTrip(): Promise<void>
  /** The native stop check rang the alarm. */
  addListener(
    event: 'tripAlarm',
    listener: () => void,
  ): Promise<PluginListenerHandle>
}

export const ParaPo = registerPlugin<ParaPoPlugin>('ParaPo')

import { registerPlugin } from '@capacitor/core'

/** Para Po's own Android plugin (android/app/.../ParaPoPlugin.java). */
export type NativeStatus = {
  notificationsGranted: boolean
  /** Battery set to "Unrestricted" for Para Po. */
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

export type ParaPoPlugin = {
  requestNotifications(): Promise<{ granted: boolean }>
  /** Rings at alarm volume, vibrates, and wakes the screen over the lock screen. */
  startAlarm(options: NativeAlarmOptions): Promise<void>
  stopAlarm(): Promise<void>
  status(): Promise<NativeStatus>
  openAppSettings(): Promise<void>
  /** Android 14+: the switch that lets the alarm wake the screen. */
  openFullScreenIntentSettings(): Promise<void>
}

export const ParaPo = registerPlugin<ParaPoPlugin>('ParaPo')

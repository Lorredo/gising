import { registerPlugin } from '@capacitor/core'

/** Para Po's own Android plugin (android/app/.../ParaPoPlugin.java). */
export type NativeStatus = {
  notificationsGranted: boolean
  /** Battery set to "Unrestricted" for Para Po. */
  batteryUnrestricted: boolean
  /** Android 14+: may show the alarm full screen over the lock screen. */
  fullScreenIntentAllowed: boolean
  sdk: number
  release: string
  manufacturer: string
  model: string
}

export type ParaPoPlugin = {
  requestNotifications(): Promise<{ granted: boolean }>
  status(): Promise<NativeStatus>
  openAppSettings(): Promise<void>
}

export const ParaPo = registerPlugin<ParaPoPlugin>('ParaPo')

import { Capacitor } from '@capacitor/core'

/**
 * Where Para Po is running, and what that platform allows. The website and
 * the Android app are the same code; only these capabilities differ.
 */
export type Capabilities = {
  /** Keeps tracking with the screen off (Android foreground service). */
  backgroundTracking: boolean
  /** Can ring and wake the screen while the phone is locked. */
  alarmWhenLocked: boolean
}

export const isNative = Capacitor.isNativePlatform()

export const capabilities: Capabilities = {
  backgroundTracking: isNative,
  alarmWhenLocked: isNative,
}

export const WEB_CAPABILITIES: Capabilities = {
  backgroundTracking: false,
  alarmWhenLocked: false,
}

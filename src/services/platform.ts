import { Capacitor } from '@capacitor/core'

/**
 * Para Po is an Android app. The same code also runs in a browser as a
 * preview for people who haven't installed it: there it only plays the demo
 * ride (no real GPS, no background tracking, no install).
 */
export type AppMode = 'app' | 'preview'

export const isNative = Capacitor.isNativePlatform()

export const appMode: AppMode = isNative ? 'app' : 'preview'

/** Where the preview sends people to get the real app. */
export const APK_URL = 'https://github.com/Lorredo/para-po/releases/latest'

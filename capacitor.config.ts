import { readFileSync } from 'node:fs'
import type { CapacitorConfig } from '@capacitor/cli'

const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as {
  version: string
}

/**
 * The Android app wraps the same Vite build as the website.
 * https://capacitorjs.com/docs/config
 */
const config: CapacitorConfig = {
  // Permanent once released: it identifies the app on every phone.
  appId: 'io.github.lorredo.parapo',
  appName: 'Para Po',
  webDir: 'dist',
  // OpenStreetMap's tile and Nominatim policies ask apps to identify
  // themselves. Inside the app the Referer is just "https://localhost".
  appendUserAgent: `ParaPo/${version} (+https://github.com/Lorredo/para-po)`,
  backgroundColor: '#0B3C5D',
  android: {
    // Required by @capacitor-community/background-geolocation: without it,
    // location updates stop after 5 minutes in the background.
    useLegacyBridge: true,
  },
}

export default config

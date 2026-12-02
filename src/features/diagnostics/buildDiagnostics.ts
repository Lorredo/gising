import type { NativeStatus } from '../../services/native/paraPo'

/**
 * A plain-text summary of what Para Po can see about the phone and the trip,
 * for testers to paste into a message. Deliberately contains no location:
 * no coordinates, no stop name.
 */
export type DiagnosticsInput = {
  version: string
  platform: 'web' | 'android'
  userAgent: string
  native: NativeStatus | null
  locationStatus: string
  locationError: string | null
  /** When the last GPS fix was taken (ms since epoch). */
  lastFixAt: number | null
  lastFixAccuracyM: number | null
  tripPhase: string
  geofenceStatus: string | null
  alarmStatus: string
  online: boolean
  recording: boolean
}

const yesNo = (value: boolean) => (value ? 'yes' : 'no')

export function buildDiagnostics(d: DiagnosticsInput, now: number): string {
  const lines = [
    `Para Po ${d.version} (${d.platform})`,
    `Time: ${new Date(now).toISOString()}`,
  ]
  const fixAgeS =
    d.lastFixAt === null
      ? null
      : Math.max(0, Math.round((now - d.lastFixAt) / 1000))
  if (d.native) {
    lines.push(
      `Device: ${d.native.manufacturer} ${d.native.model}, Android ${d.native.release} (SDK ${d.native.sdk})`,
      `Notifications allowed: ${yesNo(d.native.notificationsGranted)}`,
      `Full-screen alarms allowed: ${yesNo(d.native.fullScreenIntentAllowed)}`,
      `Battery unrestricted: ${yesNo(d.native.batteryUnrestricted)}`,
      `Offline map: ${yesNo(d.native.offlineMap)}`,
    )
  } else {
    lines.push(`Browser: ${d.userAgent}`)
  }
  lines.push(
    `Online: ${yesNo(d.online)}`,
    `Location: ${d.locationStatus}${d.locationError ? ` (${d.locationError})` : ''}`,
    `Last GPS fix: ${
      fixAgeS === null
        ? 'none'
        : `${fixAgeS} s ago, ±${Math.round(d.lastFixAccuracyM ?? 0)} m`
    }`,
    `Trip: ${d.tripPhase}${d.geofenceStatus ? ` (${d.geofenceStatus})` : ''}`,
    `Alarm: ${d.alarmStatus}`,
    `Recording ride log: ${yesNo(d.recording)}`,
  )
  return lines.join('\n')
}

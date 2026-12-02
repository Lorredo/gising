import { describe, expect, it } from 'vitest'
import { buildDiagnostics, type DiagnosticsInput } from './buildDiagnostics'

const NOW = 1_764_000_000_000

const BASE: DiagnosticsInput = {
  version: '1.0.0',
  platform: 'android',
  userAgent: 'Mozilla/5.0 ... ParaPo/1.0.0',
  native: {
    notificationsGranted: true,
    batteryUnrestricted: false,
    fullScreenIntentAllowed: true,
    offlineMap: true,
    sdk: 35,
    release: '15',
    manufacturer: 'samsung',
    model: 'SM-A556E',
  },
  locationStatus: 'tracking',
  locationError: null,
  lastFixAt: 1_764_000_000_000 - 2000,
  lastFixAccuracyM: 8.6,
  tripPhase: 'active',
  geofenceStatus: 'approaching',
  alarmStatus: 'idle',
  online: true,
  recording: false,
}

describe('buildDiagnostics', () => {
  it('summarises the phone, permissions and trip', () => {
    const text = buildDiagnostics(BASE, NOW)
    expect(text).toContain('Para Po 1.0.0 (android)')
    expect(text).toContain('Device: samsung SM-A556E, Android 15 (SDK 35)')
    expect(text).toContain('Full-screen alarms allowed: yes')
    expect(text).toContain('Battery unrestricted: no')
    expect(text).toContain('Offline map: yes')
    expect(text).toContain('Last GPS fix: 2 s ago, ±9 m')
    expect(text).toContain('Trip: active (approaching)')
  })

  it('shows the browser on the web, and missing data plainly', () => {
    const text = buildDiagnostics(
      {
        ...BASE,
        platform: 'web',
        native: null,
        locationStatus: 'error',
        locationError: 'permission-denied',
        lastFixAt: null,
        geofenceStatus: null,
        tripPhase: 'planning',
      },
      NOW,
    )
    expect(text).toContain('Browser: Mozilla/5.0')
    expect(text).toContain('Location: error (permission-denied)')
    expect(text).toContain('Last GPS fix: none')
    expect(text).toContain('Trip: planning\n')
  })

  it('never includes coordinates', () => {
    // Coordinates have 4+ decimals (the timestamp has 3).
    expect(buildDiagnostics(BASE, NOW)).not.toMatch(/\d+\.\d{4,}/)
  })
})

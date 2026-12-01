import { describe, expect, it } from 'vitest'
import { ALL_GOOD_STATUS } from '../../test/fakeNativeApi'
import { pickStatus, type StatusInput } from './pickStatus'

const CALM: StatusInput = {
  locationStatus: 'tracking',
  locationError: null,
  tripPhase: 'planning',
  snoozedUntil: null,
  native: ALL_GOOD_STATUS,
  permissionsAsked: true,
  batteryTipDismissed: false,
  gpsStale: false,
  poorAccuracyM: null,
  startedNear: false,
  online: true,
  recording: false,
  rideLogReady: false,
}

const ACTIVE: StatusInput = { ...CALM, tripPhase: 'active' }

const kind = (input: Partial<StatusInput>, base = CALM) =>
  pickStatus({ ...base, ...input })?.kind ?? null

describe('pickStatus', () => {
  it('says nothing when all is well', () => {
    expect(pickStatus(CALM)).toBeNull()
    expect(pickStatus(ACTIVE)).toBeNull()
    expect(pickStatus({ ...CALM, native: null })).toBeNull()
  })

  it('puts a snoozed alarm above everything', () => {
    expect(
      pickStatus({
        ...ACTIVE,
        snoozedUntil: 1000,
        locationStatus: 'error',
        locationError: 'permission-denied',
        online: false,
      }),
    ).toEqual({ kind: 'snoozed', until: 1000 })
  })

  it('then blocked location', () => {
    expect(
      pickStatus({
        ...CALM,
        locationStatus: 'error',
        locationError: 'permission-denied',
        native: { ...ALL_GOOD_STATUS, notificationsGranted: false },
      }),
    ).toEqual({ kind: 'location-error', error: 'permission-denied' })
  })

  it('expects permissions to be off until Para Po has asked for them', () => {
    expect(
      kind({
        native: { ...ALL_GOOD_STATUS, notificationsGranted: false },
        permissionsAsked: false,
      }),
    ).toBe(null)
  })

  it('then anything that stops the alarm ringing properly', () => {
    expect(
      kind({ native: { ...ALL_GOOD_STATUS, notificationsGranted: false } }),
    ).toBe('alarm-setup')
    expect(
      kind(
        {
          native: { ...ALL_GOOD_STATUS, fullScreenIntentAllowed: false },
          gpsStale: true,
        },
        ACTIVE,
      ),
    ).toBe('alarm-setup')
  })

  it('then trip problems, most serious first', () => {
    expect(
      kind(
        {
          gpsStale: true,
          locationError: 'timeout',
          poorAccuracyM: 80,
          startedNear: true,
        },
        ACTIVE,
      ),
    ).toBe('gps-stale')
    expect(
      pickStatus({
        ...ACTIVE,
        locationError: 'unavailable',
        poorAccuracyM: 80,
      }),
    ).toEqual({ kind: 'signal', error: 'unavailable' })
    expect(
      pickStatus({ ...ACTIVE, poorAccuracyM: 80, startedNear: true }),
    ).toEqual({ kind: 'poor-accuracy', accuracyM: 80 })
    expect(kind({ startedNear: true, online: false }, ACTIVE)).toBe(
      'started-near',
    )
  })

  it('only mentions trip details during a trip', () => {
    expect(kind({ gpsStale: true, poorAccuracyM: 80, startedNear: true })).toBe(
      null,
    )
    expect(kind({ recording: true })).toBe(null)
  })

  it('shows a signal warning even before a trip', () => {
    expect(kind({ locationError: 'timeout' })).toBe('signal')
  })

  it('then the ride log, offline, and recording', () => {
    expect(
      kind({ rideLogReady: true, online: false, tripPhase: 'ended' }),
    ).toBe('ride-log')
    expect(kind({ online: false, recording: true }, ACTIVE)).toBe('offline')
    expect(kind({ recording: true }, ACTIVE)).toBe('recording')
  })

  it('says it is finding your location, except mid-trip (the card says so)', () => {
    expect(kind({ locationStatus: 'locating' })).toBe('locating')
    expect(kind({ locationStatus: 'locating' }, ACTIVE)).toBe(null)
  })

  it('offers the battery tip last, while planning, until dismissed', () => {
    const native = { ...ALL_GOOD_STATUS, batteryUnrestricted: false }
    expect(kind({ native })).toBe('battery-tip')
    expect(kind({ native, batteryTipDismissed: true })).toBe(null)
    expect(kind({ native }, ACTIVE)).toBe(null)
    expect(kind({ native, locationStatus: 'locating' })).toBe('locating')
    expect(kind({ native, permissionsAsked: false })).toBe(null)
  })
})

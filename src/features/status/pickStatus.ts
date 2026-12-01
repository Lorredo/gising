import type { NativeStatus } from '../../services/native/paraPo'
import {
  type FatalLocationErrorKind,
  isFatalLocationError,
  type LocationErrorKind,
  type LocationWarningKind,
} from '../../services/location/types'
import type { TrackingStatus } from '../location/useLocationTracking'
import type { TripPhase } from '../trip/useTrip'

export type StatusInput = {
  locationStatus: TrackingStatus
  locationError: LocationErrorKind | null
  tripPhase: TripPhase
  /** When a snoozed alarm rings again; null if not snoozed. */
  snoozedUntil: number | null
  /** The Android app's permission state; null in the preview or until known. */
  native: NativeStatus | null
  /**
   * Para Po has asked for its permissions (at the first trip). Before that,
   * "notifications are off" is expected, not a problem.
   */
  permissionsAsked: boolean
  batteryTipDismissed: boolean
  gpsStale: boolean
  /** Set while the geofence is waiting out an inaccurate reading. */
  poorAccuracyM: number | null
  startedNear: boolean
  online: boolean
  recording: boolean
  rideLogReady: boolean
}

export type Status =
  | { kind: 'snoozed'; until: number }
  | { kind: 'location-error'; error: FatalLocationErrorKind }
  | { kind: 'alarm-setup' }
  | { kind: 'gps-stale' }
  | { kind: 'signal'; error: LocationWarningKind }
  | { kind: 'poor-accuracy'; accuracyM: number }
  | { kind: 'started-near' }
  | { kind: 'ride-log' }
  | { kind: 'offline' }
  | { kind: 'recording' }
  | { kind: 'locating' }
  | { kind: 'battery-tip' }

/**
 * The main screen has room for one line of status, so pick the one that
 * matters most right now. Order of importance:
 *
 * 1. A snoozed alarm (its "I'm getting off" button must stay in reach).
 * 2. Location blocked: nothing works until it's fixed.
 * 3. Something that stops the alarm ringing properly.
 * 4. Problems with the trip in progress (stale GPS, signal, accuracy).
 * 5. Information: started at the stop, a ride log to save, offline,
 *    recording, finding your location, the battery tip.
 */
export function pickStatus(s: StatusInput): Status | null {
  const active = s.tripPhase === 'active'

  if (s.snoozedUntil !== null) return { kind: 'snoozed', until: s.snoozedUntil }
  if (
    s.locationStatus === 'error' &&
    s.locationError &&
    isFatalLocationError(s.locationError)
  ) {
    return { kind: 'location-error', error: s.locationError }
  }
  if (
    s.native &&
    s.permissionsAsked &&
    (!s.native.notificationsGranted || !s.native.fullScreenIntentAllowed)
  ) {
    return { kind: 'alarm-setup' }
  }
  if (active && s.gpsStale) return { kind: 'gps-stale' }
  if (s.locationError === 'timeout' || s.locationError === 'unavailable') {
    return { kind: 'signal', error: s.locationError }
  }
  if (active && s.poorAccuracyM !== null) {
    return { kind: 'poor-accuracy', accuracyM: s.poorAccuracyM }
  }
  if (active && s.startedNear) return { kind: 'started-near' }
  if (s.rideLogReady) return { kind: 'ride-log' }
  if (!s.online) return { kind: 'offline' }
  if (active && s.recording) return { kind: 'recording' }
  // Mid-trip the card itself says it's finding your location.
  if (!active && s.locationStatus === 'locating') return { kind: 'locating' }
  // The battery tip waits until after the first trip.
  if (
    s.tripPhase === 'planning' &&
    s.permissionsAsked &&
    s.native &&
    !s.native.batteryUnrestricted &&
    !s.batteryTipDismissed
  ) {
    return { kind: 'battery-tip' }
  }
  return null
}

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { AlarmOverlay } from '../components/alarm/AlarmOverlay'
import { SnoozeNotice } from '../components/alarm/SnoozeNotice'
import { Logo } from '../components/brand/Logo'
import {
  type FollowTarget,
  type MapFocusRequest,
  MapView,
} from '../components/map/MapView'
import { DestinationSearch } from '../components/search/DestinationSearch'
import { SimPanel } from '../components/sim/SimPanel'
import { DiagnosticsPanel } from '../components/diagnostics/DiagnosticsPanel'
import { NativeSetupNotices } from '../components/native/NativeSetupNotices'
import { LocationNotice } from '../components/system/LocationNotice'
import { RecordToggle } from '../components/trip/RecordToggle'
import { RideLogCard } from '../components/trip/RideLogCard'
import { SoundSettings } from '../components/trip/SoundSettings'
import { TripControls } from '../components/trip/TripControls'
import { TripEndedCard } from '../components/trip/TripEndedCard'
import { TripIntroSheet } from '../components/trip/TripIntroSheet'
import { TripNotices } from '../components/trip/TripNotices'
import { TripPanel } from '../components/trip/TripPanel'
import { copy } from '../content/copy'
import { useAlarm } from '../features/alarm/useAlarm'
import type { DiagnosticsInput } from '../features/diagnostics/buildDiagnostics'
import { useNativeStatus } from '../features/native/useNativeStatus'
import { useLocationTracking } from '../features/location/useLocationTracking'
import { useOnlineStatus } from '../features/network/useOnlineStatus'
import { useSettings } from '../features/settings/useSettings'
import type { Destination } from '../features/trip/types'
import { useDistanceAnnouncer } from '../features/trip/announcements'
import {
  rideLogFilename,
  useRideRecorder,
} from '../features/trip/useRideRecorder'
import { useTrip } from '../features/trip/useTrip'
import { haversineM } from '../lib/geo/distance'
import { formatDistance } from '../lib/geo/format'
import type { LatLng } from '../lib/geo/types'
import {
  type AlarmAudio,
  alarmAudio as defaultAlarmAudio,
} from '../services/audio/alarmAudio'
import { createNativeAlarm } from '../services/audio/nativeAlarm'
import type { Place } from '../services/geocoding'
import {
  type LocationSource,
  selectLocationSource,
} from '../services/location/selectSource'
import { downloadJson } from '../services/downloadFile'
import { type ParaPoPlugin, ParaPo } from '../services/native/paraPo'
import { APK_URL, type AppMode, appMode } from '../services/platform'
import type { KeyValueStore } from '../services/storage'
import {
  vibration as defaultVibration,
  type Vibration,
} from '../services/vibration'

/** Frames about 900 m around the user: street level, with some context. */
const USER_FOCUS_RADIUS_M = 300
/**
 * How far down the map the floating overlays reach (search bar, demo
 * panel), so framed stops and riders aren't hidden under them.
 */
function useOverlayInset(ref: RefObject<HTMLElement | null>): number {
  const [inset, setInset] = useState(80)
  useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const measure = () =>
      setInset(element.offsetTop + element.offsetHeight + 12)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return inset
}

/** The demo: a simulated ride down EDSA at 10× speed. */
const DEMO_HREF = '/?sim=edsa&speed=10'

/**
 * The Android app rings through the native alarm (alarm volume, wakes the
 * screen); the browser preview uses Web Audio and the Vibration API.
 */
const nativeAlarm =
  appMode === 'app' ? createNativeAlarm(ParaPo, defaultAlarmAudio) : null
const platformAudio = nativeAlarm?.audio ?? defaultAlarmAudio
const platformVibration = nativeAlarm?.vibration ?? defaultVibration

type AppProps = {
  /** Injected in tests; defaults to real GPS, or a demo ride with ?sim. */
  locationSource?: LocationSource
  /** Injected in tests; default to the real native or Web Audio APIs. */
  audio?: AlarmAudio
  vibration?: Vibration
  settingsStore?: KeyValueStore
  /** The Android app, or the browser preview (demo ride only). */
  mode?: AppMode
  /** Para Po's Android plugin; absent in the preview. */
  nativeApi?: ParaPoPlugin | undefined
}

export default function App({
  locationSource,
  audio = platformAudio,
  vibration = platformVibration,
  settingsStore,
  mode = appMode,
  nativeApi = mode === 'app' ? ParaPo : undefined,
}: AppProps) {
  const isApp = mode === 'app'
  const [source] = useState<LocationSource>(
    () =>
      locationSource ?? selectLocationSource(window.location.search, { mode }),
  )
  const isSim = source.sim !== undefined

  const settings = useSettings(settingsStore)
  const nativeStatus = useNativeStatus(nativeApi)
  const online = useOnlineStatus()
  const { radiusM, ringtoneId } = settings
  const [destination, setDestination] = useState<Destination | null>(null)
  const [focus, setFocus] = useState<MapFocusRequest | null>(null)
  /** Follow mode during a trip; off once the user pans, on again via locate. */
  const [following, setFollowing] = useState(true)
  const [introOpen, setIntroOpen] = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)
  const topInsetPx = useOverlayInset(overlayRef)

  const location = useLocationTracking(source.provider)
  const { fix, start: startLocation, stop: stopLocation } = location

  // The alarm and the trip need each other: the trip rings the alarm, and a
  // snoozed alarm only rings again while the trip is still on.
  const tripActiveRef = useRef<() => boolean>(() => false)
  const shouldRingAgain = useCallback(() => tripActiveRef.current(), [])
  const alarm = useAlarm({ audio, vibration, ringtoneId, shouldRingAgain })

  // Centre on the user once per tracking session, on the first fix.
  const centeredRef = useRef(false)
  useEffect(() => {
    if (!fix || centeredRef.current) return
    centeredRef.current = true
    setFocus({
      center: { lat: fix.lat, lng: fix.lng },
      radiusM: USER_FOCUS_RADIUS_M,
    })
  }, [fix])

  const startTracking = useCallback(() => {
    centeredRef.current = false
    startLocation()
  }, [startLocation])

  const recorder = useRideRecorder()
  const { ring: ringAlarm } = alarm
  const { event: recordEvent } = recorder
  const handleAlarm = useCallback(
    (reason: 'arrived' | 'passed') => {
      recordEvent('alarm', reason)
      ringAlarm(reason)
    },
    [recordEvent, ringAlarm],
  )

  const trip = useTrip({
    destination,
    radiusM,
    fix,
    startLocation,
    stopLocation,
    audio,
    onAlarm: handleAlarm,
    onReading: recorder.reading,
  })

  /** Starts the trip (and the ride log, if the rider opted in). */
  const beginTrip = useCallback(() => {
    // Android 13+: the trip and alarm notifications need permission.
    void nativeApi?.requestNotifications().catch(() => {})
    // A demo ride that already reached the end starts again from the top.
    const sim = source.sim?.controller
    if (sim) {
      const { progressM, totalM } = sim.getState()
      if (progressM >= totalM) sim.seek(0)
    }
    trip.start()
    if (destination) recorder.begin(destination, radiusM)
  }, [nativeApi, source, trip, recorder, destination, radiusM])
  useEffect(() => {
    tripActiveRef.current = trip.isActive
  }, [trip.isActive])
  const tripActive = trip.phase === 'active'

  const handleLocate = useCallback(() => {
    setFollowing(true)
    if (fix) {
      setFocus({
        center: { lat: fix.lat, lng: fix.lng },
        radiusM: USER_FOCUS_RADIUS_M,
      })
      return
    }
    if (location.status === 'locating') return
    startTracking()
  }, [fix, location.status, startTracking])

  const handleStartTrip = useCallback(() => {
    setFollowing(true)
    // First trip in the app: explain that the phone can be locked, and the
    // permissions coming next. The sheet's button is then the tap that
    // starts the trip.
    if (isApp && !settings.introSeen) setIntroOpen(true)
    else beginTrip()
  }, [isApp, settings.introSeen, beginTrip])

  const handleEndTrip = useCallback(() => {
    alarm.stop()
    trip.end()
    recorder.finish('end')
  }, [alarm, trip, recorder])

  /** "I'm getting off": silence the alarm and finish the trip. */
  const handleGettingOff = useCallback(() => {
    alarm.stop()
    trip.finish()
    recorder.finish('getting-off')
  }, [alarm, trip, recorder])

  const handleTestAlarm = useCallback(() => {
    // Unlock inside this tap so the browser lets the sound play.
    void audio.unlock()
    alarm.ring('test')
  }, [audio, alarm])

  // A tapped or dragged pin is no longer the named place from search.
  const handleMapPick = useCallback((point: LatLng) => {
    setDestination({ lat: point.lat, lng: point.lng })
  }, [])

  const handleSearchPick = useCallback(
    (place: Place) => {
      const center = { lat: place.lat, lng: place.lng }
      setDestination({ ...center, name: place.name, kind: place.kind })
      setFocus({ center, radiusM })
    },
    [radiusM],
  )

  const handleUseSimStop = useCallback(
    (stop: Destination) => {
      setDestination(stop)
      setFocus({ center: { lat: stop.lat, lng: stop.lng }, radiusM })
    },
    [radiusM],
  )

  const clearDestination = useCallback(() => setDestination(null), [])

  const handlePlanAnother = useCallback(() => {
    trip.dismiss()
    setDestination(null)
  }, [trip])

  const distanceM = destination && fix ? haversineM(fix, destination) : null
  const announcement = useDistanceAnnouncer(distanceM, radiusM, tripActive)
  const follow: FollowTarget | null =
    trip.phase === 'active' && following && fix && destination
      ? { user: fix, stop: destination, radiusM }
      : null
  const ringing = alarm.state.status === 'ringing' ? alarm.state : null
  const diagnostics: DiagnosticsInput = {
    version: __APP_VERSION__,
    platform: isApp ? 'android' : 'web',
    userAgent: navigator.userAgent,
    native: nativeStatus,
    locationStatus: location.status,
    locationError: location.error,
    lastFixAt: fix?.timestamp ?? null,
    lastFixAccuracyM: fix?.accuracyM ?? null,
    tripPhase: trip.phase,
    geofenceStatus: trip.result?.state.status ?? null,
    alarmStatus: alarm.state.status,
    online,
    recording: recorder.recording,
  }
  // While a dialog is open, everything behind it is unreachable (inert).
  const modalOpen = ringing !== null || introOpen

  return (
    <>
      <div className="flex h-full flex-col" inert={modalOpen}>
        <header className="flex items-center gap-3 bg-navy px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 text-white">
          <Logo size={32} />
          <div>
            <h1 className="text-base leading-tight font-bold">
              {copy.appName}
            </h1>
            <p className="text-xs text-white/80">
              {isApp ? copy.tagline : copy.preview.banner}
            </p>
          </div>
          {!isApp && (
            <a
              href={APK_URL}
              className="ml-auto rounded-full bg-jeep-yellow px-3 py-1.5 text-sm font-bold text-navy focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
            >
              {copy.preview.getApp}
            </a>
          )}
        </header>

        <main className="relative min-h-0 flex-1">
          <MapView
            destination={destination}
            radiusM={radiusM}
            focus={focus}
            onDestinationChange={handleMapPick}
            userFix={fix}
            locateStatus={location.status}
            onLocate={handleLocate}
            follow={follow}
            onUserPan={() => setFollowing(false)}
            topInsetPx={topInsetPx}
          />
          {/* Everything floating over the top of the map, measured so the map
              can keep framed things out from under it. */}
          <div
            ref={overlayRef}
            className="pointer-events-none absolute inset-x-3 top-3 z-[1000] space-y-2"
          >
            {/* Mid-trip, the map needs the room more than search does. */}
            {!tripActive && <DestinationSearch onPick={handleSearchPick} />}
            {source.sim && (
              <SimPanel
                controller={source.sim.controller}
                suggestedStop={source.sim.route.suggestedStop}
                onUseStop={handleUseSimStop}
                exitHref={isApp ? '/' : undefined}
              />
            )}
          </div>
        </main>

        <TripPanel
          destination={destination}
          radiusM={radiusM}
          onRadiusChange={settings.setRadiusM}
          onClearDestination={clearDestination}
          clearDisabled={trip.phase === 'active'}
          settingsSummary={
            trip.phase === 'active'
              ? copy.trip.settingsSummary(
                  formatDistance(radiusM),
                  copy.sound.ringtones[ringtoneId],
                )
              : undefined
          }
          distanceM={distanceM}
          accuracyM={fix?.accuracyM ?? null}
          notice={
            <>
              <NativeSetupNotices
                status={nativeStatus}
                onOpenFullScreenSettings={() =>
                  void nativeApi?.openFullScreenIntentSettings()
                }
                onOpenAppSettings={() => void nativeApi?.openAppSettings()}
                batteryTipDismissed={settings.batteryTipDismissed}
                onDismissBatteryTip={settings.dismissBatteryTip}
              />
              {!online && (
                <p
                  role="status"
                  className="rounded-xl bg-jeep-yellow/25 p-3 text-sm text-ink"
                >
                  {copy.network.offline}
                </p>
              )}
              {recorder.recording && (
                <p
                  role="status"
                  className="rounded-xl bg-navy/10 p-3 text-sm text-ink"
                >
                  {copy.record.recording}
                </p>
              )}
              {recorder.finished && (
                <RideLogCard
                  log={recorder.finished}
                  onDownload={() => {
                    const log = recorder.finished!
                    downloadJson(rideLogFilename(log), log)
                  }}
                  onDiscard={recorder.dismiss}
                />
              )}
              {trip.phase === 'ended' && (
                <TripEndedCard onDone={handlePlanAnother} />
              )}
              {alarm.state.status === 'snoozed' && (
                <SnoozeNotice
                  until={alarm.state.until}
                  onTurnOff={handleGettingOff}
                />
              )}
              {trip.phase === 'active' && (
                <TripNotices
                  backgroundTracking={isApp}
                  startedNear={trip.startedNear}
                  stopName={destination?.name}
                  gpsStale={trip.gpsStale}
                  rejectReason={trip.result?.rejectReason}
                  accuracyM={fix?.accuracyM ?? null}
                />
              )}
              <LocationNotice
                status={location.status}
                error={location.error}
                onDismiss={location.stop}
              />
            </>
          }
          footer={
            <>
              <SoundSettings
                audio={audio}
                ringtoneId={ringtoneId}
                onRingtoneChange={settings.setRingtoneId}
                onTestAlarm={handleTestAlarm}
              />
              <RecordToggle
                checked={recorder.enabled}
                disabled={tripActive}
                onChange={recorder.setEnabled}
              >
                <DiagnosticsPanel input={diagnostics} />
              </RecordToggle>
            </>
          }
          emptyExtra={
            !isApp || isSim ? undefined : (
              <a
                href={DEMO_HREF}
                className="mt-1 inline-block rounded text-sm font-semibold text-navy underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-navy focus-visible:outline-none"
              >
                {copy.demo.try}
              </a>
            )
          }
          actions={
            <TripControls
              phase={trip.phase}
              canStart={destination !== null}
              onStart={handleStartTrip}
              onEnd={handleEndTrip}
            />
          }
        />

        {/* Spoken milestones for screen-reader users during a trip. */}
        <p
          role="status"
          aria-live="polite"
          className="sr-only"
          data-testid="trip-announcer"
        >
          {announcement}
        </p>
      </div>

      {ringing && (
        <AlarmOverlay
          reason={ringing.reason}
          stopName={destination?.name}
          distanceM={distanceM}
          onStop={ringing.reason === 'test' ? alarm.stop : handleGettingOff}
          onSnooze={
            ringing.reason === 'test'
              ? undefined
              : () => {
                  recorder.event('snooze')
                  alarm.snooze()
                }
          }
        />
      )}

      {introOpen && (
        <TripIntroSheet
          onStart={() => {
            setIntroOpen(false)
            settings.markIntroSeen()
            // Still inside the tap, so the trip can unlock sound.
            beginTrip()
          }}
          onCancel={() => setIntroOpen(false)}
        />
      )}
    </>
  )
}

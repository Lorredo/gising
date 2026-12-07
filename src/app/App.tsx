import { Settings2 } from 'lucide-react'
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { AlarmOverlay } from '../components/alarm/AlarmOverlay'
import {
  type FollowTarget,
  type MapFocusRequest,
  MapView,
} from '../components/map/MapView'
import { DestinationSearch } from '../components/search/DestinationSearch'
import { SettingsScreen } from '../components/settings/SettingsScreen'
import { SimPanel } from '../components/sim/SimPanel'
import { StatusSlot } from '../components/status/StatusSlot'
import {
  ActiveCard,
  EndedCard,
  PlanningCard,
  StopCard,
} from '../components/trip/TripCard'
import { TripIntroSheet } from '../components/trip/TripIntroSheet'
import { IconButton } from '../components/ui/IconButton'
import { copy } from '../content/copy'
import { useAlarm } from '../features/alarm/useAlarm'
import type { DiagnosticsInput } from '../features/diagnostics/buildDiagnostics'
import { useLocationTracking } from '../features/location/useLocationTracking'
import { useNativeStatus } from '../features/native/useNativeStatus'
import { useOnlineStatus } from '../features/network/useOnlineStatus'
import { useSettings } from '../features/settings/useSettings'
import { pickStatus } from '../features/status/pickStatus'
import type { Destination } from '../features/trip/types'
import { useDistanceAnnouncer } from '../features/trip/announcements'
import {
  rideLogFilename,
  useRideRecorder,
} from '../features/trip/useRideRecorder'
import { useNativeTripGuard } from '../features/trip/useNativeTripGuard'
import { useTrip } from '../features/trip/useTrip'
import { haversineM } from '../lib/geo/distance'
import type { LatLng } from '../lib/geo/types'
import {
  type AlarmAudio,
  alarmAudio as defaultAlarmAudio,
} from '../services/audio/alarmAudio'
import { createNativeAlarm } from '../services/audio/nativeAlarm'
import {
  type BackButton,
  createBackButton,
  NO_BACK_BUTTON,
} from '../services/backButton'
import { downloadJson } from '../services/downloadFile'
import type { Place } from '../services/geocoding'
import {
  type LocationSource,
  selectLocationSource,
} from '../services/location/selectSource'
import { type ParaPoPlugin, ParaPo } from '../services/native/paraPo'
import { APK_URL, type AppMode, appMode } from '../services/platform'
import type { KeyValueStore } from '../services/storage'
import {
  vibration as defaultVibration,
  type Vibration,
} from '../services/vibration'

/** Frames about 900 m around the user: street level, with some context. */
const USER_FOCUS_RADIUS_M = 300
/** The demo: a simulated ride down EDSA at 10× speed. */
const DEMO_HREF = '/?sim=edsa&speed=10'
const SOURCE_URL = 'https://github.com/Lorredo/gising'

/** How far the floating UI at the top reaches down the map. */
function useTopInset(ref: RefObject<HTMLElement | null>): number {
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

/** How far the floating UI at the bottom reaches up the map. */
function useBottomInset(ref: RefObject<HTMLElement | null>): number {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const element = ref.current
    const parent = element?.offsetParent
    if (!element || !parent || typeof ResizeObserver === 'undefined') return
    const measure = () =>
      setInset(Math.max(0, parent.clientHeight - element.offsetTop + 12))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    observer.observe(parent)
    return () => observer.disconnect()
  }, [ref])
  return inset
}

/**
 * The Android app rings through the native alarm (alarm volume, wakes the
 * screen); the browser preview uses Web Audio and the Vibration API.
 */
const nativeAlarm =
  appMode === 'app' ? createNativeAlarm(ParaPo, defaultAlarmAudio) : null
const platformAudio = nativeAlarm?.audio ?? defaultAlarmAudio
const platformVibration = nativeAlarm?.vibration ?? defaultVibration
const platformBackButton =
  appMode === 'app' ? createBackButton() : NO_BACK_BUTTON

type AppProps = {
  /** Injected in tests; defaults to real GPS, or a demo ride with ?sim. */
  locationSource?: LocationSource
  /** Injected in tests; default to the real native or Web Audio APIs. */
  audio?: AlarmAudio
  vibration?: Vibration
  settingsStore?: KeyValueStore
  /** The Android app, or the browser preview (demo ride only). */
  mode?: AppMode
  /** Gising's Android plugin; absent in the preview. */
  nativeApi?: ParaPoPlugin | undefined
  backButton?: BackButton
  /** Leaves the page (for the demo ride switch). Injected in tests. */
  navigate?: (href: string) => void
}

export default function App({
  locationSource,
  audio = platformAudio,
  vibration = platformVibration,
  settingsStore,
  mode = appMode,
  nativeApi = mode === 'app' ? ParaPo : undefined,
  backButton = mode === 'app' ? platformBackButton : NO_BACK_BUTTON,
  navigate = (href) => window.location.assign(href),
}: AppProps) {
  const isApp = mode === 'app'
  const [source] = useState<LocationSource>(
    () =>
      locationSource ?? selectLocationSource(window.location.search, { mode }),
  )

  const settings = useSettings(settingsStore)
  const { status: nativeStatus, refresh: refreshNativeStatus } =
    useNativeStatus(nativeApi)
  const online = useOnlineStatus()
  const { radiusM, ringtoneId } = settings
  const [destination, setDestination] = useState<Destination | null>(null)
  const [focus, setFocus] = useState<MapFocusRequest | null>(null)
  /** Follow mode during a trip; off once the user pans, on again via locate. */
  const [following, setFollowing] = useState(true)
  const [introOpen, setIntroOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  const topInsetPx = useTopInset(topRef)
  const bottomInsetPx = useBottomInset(bottomRef)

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
    // Android 13+: the trip and alarm notifications need permission. The
    // dialog doesn't background the app, so check the answer afterwards.
    void nativeApi
      ?.requestNotifications()
      .then(refreshNativeStatus)
      .catch(() => {})
    // A demo ride that already reached the end starts again from the top.
    const sim = source.sim?.controller
    if (sim) {
      const { progressM, totalM } = sim.getState()
      if (progressM >= totalM) sim.seek(0)
    }
    trip.start()
    if (destination) recorder.begin(destination, radiusM)
  }, [
    nativeApi,
    refreshNativeStatus,
    source,
    trip,
    recorder,
    destination,
    radiusM,
  ])
  useEffect(() => {
    tripActiveRef.current = trip.isActive
  }, [trip.isActive])
  const tripActive = trip.phase === 'active'

  // Screen off on a real phone: the native side keeps watching for the stop.
  const alarmStatus = alarm.state.status
  const { isActive: isTripActive } = trip
  const handleNativeRing = useCallback(() => {
    if (isTripActive() && alarmStatus !== 'ringing') handleAlarm('arrived')
  }, [isTripActive, alarmStatus, handleAlarm])
  useNativeTripGuard({
    nativeApi,
    enabled: !source.sim,
    active: tripActive,
    destination,
    radiusM,
    ringtoneId,
    onRing: handleNativeRing,
  })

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

  const handlePlanAnother = useCallback(() => {
    trip.dismiss()
    setDestination(null)
  }, [trip])

  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])
  // Back on the map, focus returns to the button that opened Settings.
  const wasSettingsOpen = useRef(false)
  useEffect(() => {
    if (wasSettingsOpen.current && !settingsOpen) {
      settingsButtonRef.current?.focus()
    }
    wasSettingsOpen.current = settingsOpen
  }, [settingsOpen])

  const ringing = alarm.state.status === 'ringing' ? alarm.state : null

  // Android back: close what's open, else background the app. It never ends
  // a trip, and never dismisses a ringing alarm.
  const handleBack = useRef(() => {})
  useEffect(() => {
    handleBack.current = () => {
      if (ringing) return
      if (introOpen) setIntroOpen(false)
      else if (settingsOpen) setSettingsOpen(false)
      else backButton.minimize()
    }
  }, [ringing, introOpen, settingsOpen, backButton])
  useEffect(
    () => backButton.subscribe(() => handleBack.current()),
    [backButton],
  )

  const distanceM = destination && fix ? haversineM(fix, destination) : null
  const announcement = useDistanceAnnouncer(distanceM, radiusM, tripActive)
  const follow: FollowTarget | null =
    tripActive && following && fix && destination
      ? { user: fix, stop: destination, radiusM }
      : null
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
  const status = pickStatus({
    locationStatus: location.status,
    locationError: location.error,
    tripPhase: trip.phase,
    snoozedUntil: alarm.state.status === 'snoozed' ? alarm.state.until : null,
    native: isApp ? nativeStatus : null,
    permissionsAsked: settings.introSeen,
    batteryTipDismissed: settings.batteryTipDismissed,
    gpsStale: trip.gpsStale,
    poorAccuracyM:
      trip.result?.rejectReason === 'inaccurate' && fix ? fix.accuracyM : null,
    startedNear: trip.startedNear,
    online,
    recording: recorder.recording,
    rideLogReady: recorder.finished !== null,
  })

  const card =
    trip.phase === 'ended' ? (
      <EndedCard onDone={handlePlanAnother} />
    ) : tripActive && destination ? (
      <ActiveCard
        destination={destination}
        distanceM={distanceM}
        backgroundTracking={isApp}
        onEnd={handleEndTrip}
      />
    ) : destination ? (
      <StopCard
        destination={destination}
        radiusM={radiusM}
        onRadiusChange={settings.setRadiusM}
        distanceM={distanceM}
        accuracyM={fix?.accuracyM ?? null}
        onClear={() => setDestination(null)}
        onStart={handleStartTrip}
      />
    ) : (
      <PlanningCard />
    )

  // While a dialog is open, everything behind it is unreachable (inert).
  const modalOpen = ringing !== null || introOpen || settingsOpen

  return (
    <>
      <div className="relative h-full overflow-hidden" inert={modalOpen}>
        <h1 className="sr-only">{copy.appName}</h1>
        <main className="absolute inset-0">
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
            bottomInsetPx={bottomInsetPx}
          />
        </main>

        {/* Floating over the top of the map, measured so the map can keep
            framed things out from under it. */}
        <div
          ref={topRef}
          className="pointer-events-none absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[1000] mx-auto max-w-md space-y-2"
        >
          {!isApp && (
            <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-fg py-1.5 pr-1.5 pl-4 text-sm text-canvas shadow-float">
              <span className="min-w-0 flex-1 truncate">
                {copy.preview.banner}
              </span>
              <a
                href={APK_URL}
                className="shrink-0 rounded-full bg-accent px-3 py-1.5 font-semibold text-on-accent focus-visible:ring-2 focus-visible:ring-canvas focus-visible:outline-none"
              >
                {copy.preview.getApp}
              </a>
            </div>
          )}
          <div className="flex items-start gap-2">
            {/* Mid-trip, the map needs the room more than search does. */}
            {tripActive ? (
              <span className="flex-1" />
            ) : (
              <DestinationSearch onPick={handleSearchPick} />
            )}
            <IconButton
              ref={settingsButtonRef}
              look="floating"
              label={copy.settings.open}
              icon={<Settings2 size={20} aria-hidden="true" />}
              onClick={openSettings}
              className="pointer-events-auto"
            />
          </div>
          {source.sim && (
            <SimPanel
              controller={source.sim.controller}
              suggestedStop={source.sim.route.suggestedStop}
              onUseStop={handleUseSimStop}
              exitHref={isApp ? '/' : undefined}
            />
          )}
        </div>

        {/* Floating over the bottom: one status line and one card. */}
        <div
          ref={bottomRef}
          className="pointer-events-none absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[1000] mx-auto max-w-md space-y-2 *:pointer-events-auto"
        >
          <StatusSlot
            status={status}
            stopName={destination?.name}
            rideLog={recorder.finished}
            onGettingOff={handleGettingOff}
            onDismissLocationError={location.stop}
            onOpenSettings={openSettings}
            onDismissBatteryTip={settings.dismissBatteryTip}
            onDownloadRideLog={() => {
              const log = recorder.finished
              if (log) downloadJson(rideLogFilename(log), log)
            }}
            onDiscardRideLog={recorder.dismiss}
          />
          {card}
        </div>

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

      {settingsOpen && (
        <div inert={ringing !== null || introOpen}>
          <SettingsScreen
            onClose={closeSettings}
            isApp={isApp}
            audio={audio}
            ringtoneId={ringtoneId}
            onRingtoneChange={settings.setRingtoneId}
            onTestAlarm={handleTestAlarm}
            radiusM={radiusM}
            onRadiusChange={settings.setRadiusM}
            nativeStatus={nativeStatus}
            onOpenAppSettings={() => void nativeApi?.openAppSettings()}
            onOpenFullScreenSettings={() =>
              void nativeApi?.openFullScreenIntentSettings()
            }
            inDemo={source.sim !== undefined}
            onDemo={() => navigate(DEMO_HREF)}
            onExitDemo={() => navigate('/')}
            recordEnabled={recorder.enabled}
            recordLocked={tripActive}
            onRecordChange={recorder.setEnabled}
            diagnostics={diagnostics}
            version={__APP_VERSION__}
            sourceUrl={SOURCE_URL}
          />
        </div>
      )}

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

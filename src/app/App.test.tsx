import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MapFocusRequest } from '../components/map/MapView'
import { copy } from '../content/copy'
import { offsetM } from '../lib/geo/distance'
import type { LatLng } from '../lib/geo/types'
import type { BackButton } from '../services/backButton'
import { selectLocationSource } from '../services/location/selectSource'
import type { LocationFix } from '../services/location/types'
import type { NativeStatus } from '../services/native/paraPo'
import { SETTINGS_KEY } from '../services/settings'
import { createMemoryStore } from '../services/storage'
import { createFakeAudio, createFakeVibration } from '../test/fakeAlarm'
import { createFakeProvider } from '../test/fakeLocationProvider'
import { createFakeNativeApi } from '../test/fakeNativeApi'
import App from './App'

// Leaflet needs real layout, so the map itself is covered by Playwright.
// Here a stub map lets us drive taps and inspect what App passes in.
vi.mock('../components/map/MapView', () => ({
  MapView: (props: {
    destination: LatLng | null
    radiusM: number
    focus: MapFocusRequest | null
    onDestinationChange: (next: LatLng) => void
    userFix: LocationFix | null
    locateStatus: string
    onLocate: () => void
  }) => (
    <div
      data-testid="map"
      data-radius={props.radiusM}
      data-has-destination={props.destination !== null}
      data-focus={
        props.focus ? `${props.focus.center.lat},${props.focus.center.lng}` : ''
      }
      data-user={
        props.userFix ? `${props.userFix.lat},${props.userFix.lng}` : ''
      }
      data-locate-status={props.locateStatus}
    >
      <button
        type="button"
        onClick={() =>
          props.onDestinationChange({ lat: 14.6537, lng: 121.0328 })
        }
      >
        tap map
      </button>
      <button type="button" onClick={props.onLocate}>
        locate
      </button>
    </div>
  ),
}))

/** A back button we can press from the test. */
function createFakeBackButton() {
  let handler: (() => void) | null = null
  const backButton = {
    subscribe: vi.fn((next: () => void) => {
      handler = next
      return () => {
        handler = null
      }
    }),
    minimize: vi.fn(),
  } satisfies BackButton
  return { backButton, press: () => act(() => handler?.()) }
}

type RenderOptions = {
  locationSource?: Parameters<typeof App>[0]['locationSource']
  settingsStore?: ReturnType<typeof createMemoryStore>
  native?: Partial<NativeStatus>
}

/** The Android app, with everything faked. */
function renderApp({
  locationSource,
  settingsStore = createMemoryStore(),
  native,
}: RenderOptions = {}) {
  const gps = createFakeProvider()
  const { audio } = createFakeAudio()
  const vibration = createFakeVibration()
  const nativeApi = createFakeNativeApi(native)
  const back = createFakeBackButton()
  const navigate = vi.fn()
  const view = render(
    <App
      locationSource={locationSource ?? { provider: gps.provider }}
      audio={audio}
      vibration={vibration}
      settingsStore={settingsStore}
      mode="app"
      nativeApi={nativeApi}
      backButton={back.backButton}
      navigate={navigate}
    />,
  )
  let t = Date.now()
  /** A GPS reading `northM` m north of the tapped stop, `gapS` after the last. */
  const ride = (northM: number, gapS = 10) => {
    t += gapS * 1000
    gps.emit(offsetM(TAPPED, northM, 0), { timestamp: t, accuracyM: 10 })
  }
  return {
    gps,
    audio,
    vibration,
    nativeApi,
    back,
    navigate,
    settingsStore,
    ride,
    ...view,
  }
}

const AYALA = { lat: 14.5492, lng: 121.0279 }
/** Where the stub map's "tap map" button drops the pin. */
const TAPPED = { lat: 14.6537, lng: 121.0328 }
const BUENDIA = { lat: 14.5543, lng: 121.0345 }

const map = () => screen.getByTestId('map')
const card = () => screen.getByRole('region', { name: copy.setup.sectionLabel })
const tapMap = () =>
  fireEvent.click(screen.getByRole('button', { name: 'tap map' }))
const locate = () =>
  fireEvent.click(screen.getByRole('button', { name: 'locate' }))

/**
 * Taps Start trip, then "Got it" on the first-trip intro if it appears.
 * That second tap is the one that starts the trip.
 */
function startTrip() {
  fireEvent.click(screen.getByRole('button', { name: copy.trip.start }))
  const intro = screen.queryByRole('button', { name: copy.tripIntro.start })
  if (intro) fireEvent.click(intro)
}

function openSettings() {
  fireEvent.click(screen.getByRole('button', { name: copy.settings.open }))
  return screen.getByRole('dialog', { name: copy.settings.title })
}

function closeSettings() {
  fireEvent.click(screen.getByRole('button', { name: copy.settings.back }))
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('App', () => {
  it('is titled Gising, for screen readers', () => {
    renderApp()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Gising' }),
    ).toBeInTheDocument()
  })

  it('starts with no stop: one line on how to set it, and a 300 m radius', () => {
    renderApp()
    expect(
      within(card()).getByRole('heading', { name: copy.setup.emptyTitle }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: copy.trip.start })).toBeNull()
    expect(map()).toHaveAttribute('data-radius', '300')
  })

  it('sets a dropped pin from a map tap, then clears it', () => {
    renderApp()
    tapMap()
    expect(
      within(card()).getByRole('heading', { name: copy.setup.droppedPin }),
    ).toBeInTheDocument()
    expect(within(card()).getByText('14.6537, 121.0328')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: copy.setup.clear }))
    expect(
      within(card()).getByRole('heading', { name: copy.setup.emptyTitle }),
    ).toBeInTheDocument()
    expect(map()).toHaveAttribute('data-has-destination', 'false')
  })

  it('picks the alert distance with the chips', () => {
    renderApp()
    tapMap()
    fireEvent.click(within(card()).getByRole('button', { name: '1 km' }))
    expect(map()).toHaveAttribute('data-radius', '1000')
    expect(
      within(card()).getByRole('button', { name: '1 km' }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  it('sets a named stop from search and frames it on the map', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify([
              {
                place_id: 9,
                lat: '14.5547',
                lon: '121.0244',
                name: 'Ayala Station',
                category: 'railway',
                type: 'station',
                display_name:
                  'Ayala Station, EDSA, Makati, Metro Manila, Philippines',
              },
            ]),
          ),
      ),
    )
    renderApp()

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'Ayala MRT' },
    })
    fireEvent.click(screen.getByRole('button', { name: copy.search.submit }))
    fireEvent.click(
      await screen.findByRole('button', { name: /Ayala Station/ }),
    )

    expect(
      within(card()).getByRole('heading', { name: 'Ayala Station' }),
    ).toBeVisible()
    expect(card()).toHaveTextContent('Train station · 14.5547, 121.0244')
    expect(map()).toHaveAttribute('data-focus', '14.5547,121.0244')

    // Moving the pin by hand drops the place name.
    tapMap()
    expect(
      within(card()).getByRole('heading', { name: copy.setup.droppedPin }),
    ).toBeInTheDocument()
  })

  describe('location', () => {
    it('tracks on the locate tap and centres on the first fix', () => {
      const { gps } = renderApp()
      locate()
      // Android shows its own permission dialog; there's no sheet before it.
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(gps.provider.start).toHaveBeenCalledTimes(1)
      expect(screen.getByText(copy.location.locating)).toBeInTheDocument()

      gps.emit(BUENDIA)
      expect(map()).toHaveAttribute('data-user', '14.5543,121.0345')
      expect(map()).toHaveAttribute('data-focus', '14.5543,121.0345')
      expect(map()).toHaveAttribute('data-locate-status', 'tracking')
      expect(screen.queryByText(copy.location.locating)).toBeNull()
    })

    it('shows how far away the stop is, with GPS accuracy', () => {
      const { gps } = renderApp()
      locate()
      gps.emit(BUENDIA, { accuracyM: 14 })
      expect(screen.queryByTestId('distance-readout')).toBeNull()

      tapMap()
      gps.emit(AYALA, { accuracyM: 9 })
      // Ayala → the tapped pin (14.6537, 121.0328) is about 11.6 km.
      expect(within(card()).getByTestId('distance-readout')).toHaveTextContent(
        '12 km away · GPS ±9 m',
      )
    })

    it('re-centres on the user when tapped while tracking', () => {
      const { gps } = renderApp()
      locate()
      gps.emit(BUENDIA)
      tapMap()
      expect(map()).toHaveAttribute('data-focus', '14.5543,121.0345')

      gps.emit(AYALA)
      locate()
      expect(map()).toHaveAttribute('data-focus', '14.5492,121.0279')
    })

    it('explains how to unblock location, and OK resets', () => {
      const { gps } = renderApp()
      locate()
      gps.fail('permission-denied')

      const alert = screen.getByRole('alert')
      expect(alert).toHaveTextContent(
        copy.location.errors['permission-denied'].title,
      )
      expect(map()).toHaveAttribute('data-locate-status', 'error')

      fireEvent.click(
        within(alert).getByRole('button', { name: copy.location.dismiss }),
      )
      expect(screen.queryByRole('alert')).toBeNull()
      expect(map()).toHaveAttribute('data-locate-status', 'off')
    })

    it('warns about a weak signal without stopping', () => {
      const { gps } = renderApp()
      locate()
      gps.emit(AYALA)
      gps.fail('timeout')
      expect(screen.getByText(copy.location.weakSignal)).toBeInTheDocument()
      expect(gps.running).toBe(true)
    })

    it('says when the signal drops, and recovers without any tap', () => {
      const { gps } = renderApp()
      locate()
      gps.emit(AYALA)
      gps.fail('unavailable')
      expect(screen.getByText(copy.location.signalLost)).toBeInTheDocument()
      expect(screen.queryByRole('alert')).toBeNull()

      gps.emit(BUENDIA)
      expect(screen.queryByText(copy.location.signalLost)).toBeNull()
      expect(map()).toHaveAttribute('data-user', '14.5543,121.0345')
    })
  })

  describe('demo ride (?sim)', () => {
    it('offers ride controls, a suggested stop, and a way out', () => {
      vi.useFakeTimers()
      renderApp({ locationSource: selectLocationSource('?sim') })
      expect(screen.getByRole('link', { name: copy.sim.exit })).toHaveAttribute(
        'href',
        '/',
      )
      fireEvent.click(
        screen.getByRole('button', { name: copy.sim.useStop('Ayala') }),
      )
      expect(
        within(card()).getByRole('heading', { name: 'Ayala' }),
      ).toBeInTheDocument()

      startTrip()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(map().dataset.user).not.toBe('')
      // North Avenue to Ayala is roughly 12 km by straight line.
      expect(within(card()).getByTestId('distance-readout')).toHaveTextContent(
        /km to go/,
      )
    })
  })

  describe('alarm', () => {
    it('test alarm (in Settings): unlocks sound, rings, and "Done" stops it', () => {
      const { audio, vibration } = renderApp()
      const settings = openSettings()
      fireEvent.click(
        within(settings).getByRole('button', { name: /Test alarm/ }),
      )

      const dialog = screen.getByRole('alertdialog', { name: 'Gising!' })
      expect(dialog).toHaveAccessibleDescription(copy.alarm.body.test)
      expect(audio.unlock).toHaveBeenCalled()
      expect(audio.play).toHaveBeenCalledWith('jeepney', {
        loop: true,
        crescendo: false,
        notification: { title: 'Gising!', body: copy.alarm.body.test },
      })
      expect(vibration.start).toHaveBeenCalled()
      // No snooze on a test, and Settings behind it is unreachable.
      expect(
        within(dialog).queryByRole('button', { name: copy.alarm.snooze }),
      ).toBeNull()
      expect(settings.closest('[inert]')).not.toBeNull()

      fireEvent.click(
        within(dialog).getByRole('button', { name: copy.alarm.done }),
      )
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(audio.stop).toHaveBeenCalled()
      expect(vibration.stop).toHaveBeenCalled()
    })

    it('rings with the chosen sound', () => {
      const { audio } = renderApp()
      const settings = openSettings()
      fireEvent.click(within(settings).getByRole('radio', { name: 'Beeps' }))
      fireEvent.click(
        within(settings).getByRole('button', { name: /Test alarm/ }),
      )
      expect(audio.play).toHaveBeenLastCalledWith('beeps', expect.anything())
    })

    it('a dropped pin has no name, so the alarm shows no "where" line', () => {
      renderApp()
      tapMap()
      const settings = openSettings()
      fireEvent.click(
        within(settings).getByRole('button', { name: /Test alarm/ }),
      )
      expect(
        within(screen.getByRole('alertdialog')).queryByText(/away/),
      ).toBeNull()
    })

    it('shows the stop name and live distance on the alarm screen', () => {
      vi.useFakeTimers()
      renderApp({ locationSource: selectLocationSource('?sim') })
      fireEvent.click(
        screen.getByRole('button', { name: copy.sim.useStop('Ayala') }),
      )
      startTrip()
      const settings = openSettings()
      fireEvent.click(
        within(settings).getByRole('button', { name: /Test alarm/ }),
      )
      // The demo ride starts at North Avenue, about 12 km from Ayala.
      expect(
        within(screen.getByRole('alertdialog')).getByText(
          /^Ayala · 1\d km away$/,
        ),
      ).toBeInTheDocument()
    })
  })

  describe('trip', () => {
    it('first trip: explains locking the phone, then one tap starts everything', async () => {
      const { gps, audio, nativeApi } = renderApp()
      tapMap()
      fireEvent.click(screen.getByRole('button', { name: copy.trip.start }))

      const intro = screen.getByRole('dialog', { name: copy.tripIntro.title })
      expect(intro).toHaveTextContent(copy.tripIntro.lockOk)
      expect(intro).toHaveTextContent(copy.tripIntro.permissions)
      expect(gps.provider.start).not.toHaveBeenCalled()
      fireEvent.click(
        within(intro).getByRole('button', { name: copy.tripIntro.start }),
      )
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(audio.unlock).toHaveBeenCalled()
      // Android 13+: the trip and alarm notifications need permission.
      expect(nativeApi.requestNotifications).toHaveBeenCalled()
      expect(gps.provider.start).toHaveBeenCalled()
      // The permission dialog doesn't background the app, so Gising checks
      // the answer itself.
      await waitFor(() => expect(nativeApi.status).toHaveBeenCalledTimes(2))

      expect(card()).toHaveTextContent(copy.trip.watching)
      expect(within(card()).getByText(copy.location.locating)).toBeVisible()
      expect(screen.getByRole('button', { name: copy.trip.end })).toBeVisible()
      // Mid-trip: no search, and the stop can't be cleared.
      expect(screen.queryByRole('searchbox')).toBeNull()
      expect(
        screen.queryByRole('button', { name: copy.setup.clear }),
      ).toBeNull()
    })

    it('rings by itself on arrival, and "I\'m getting off" ends the trip', () => {
      const { gps, audio, vibration, ride } = renderApp()
      tapMap()
      startTrip()
      for (const n of [900, 800, 700, 600, 500, 400]) ride(n)
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(within(card()).getByTestId('distance-readout')).toHaveTextContent(
        '400 m to go',
      )

      ride(290)
      ride(280)
      const dialog = screen.getByRole('alertdialog', { name: 'Gising!' })
      expect(dialog).toHaveAccessibleDescription(copy.alarm.body.arrived)
      expect(audio.play).toHaveBeenLastCalledWith('jeepney', {
        loop: true,
        crescendo: true,
        notification: { title: 'Gising!', body: copy.alarm.body.arrived },
      })
      expect(vibration.start).toHaveBeenCalled()

      fireEvent.click(
        within(dialog).getByRole('button', { name: copy.alarm.stop }),
      )
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(card()).toHaveTextContent(copy.trip.ended.title)
      expect(audio.stop).toHaveBeenCalled()
      expect(gps.running).toBe(false)

      fireEvent.click(
        screen.getByRole('button', { name: copy.trip.ended.done }),
      )
      expect(
        within(card()).getByRole('heading', { name: copy.setup.emptyTitle }),
      ).toBeInTheDocument()
    })

    it('screen off: the native stop check is armed for the trip, and its ring shows the alarm once', async () => {
      const { audio, nativeApi, ride } = renderApp()
      tapMap()
      startTrip()
      expect(nativeApi.armTrip).toHaveBeenCalledWith(
        expect.objectContaining({ lat: TAPPED.lat, lng: TAPPED.lng }),
      )
      await act(() => Promise.resolve())

      act(() => nativeApi.fireTripAlarm())
      const dialog = screen.getByRole('alertdialog', { name: 'Gising!' })
      expect(dialog).toHaveAccessibleDescription(copy.alarm.body.arrived)
      expect(audio.play).toHaveBeenCalledTimes(1)

      // The WebView wakes and its own geofence agrees: no second alarm.
      act(() => nativeApi.fireTripAlarm())
      expect(audio.play).toHaveBeenCalledTimes(1)
      ride(900)
      expect(screen.getByRole('alertdialog')).toBeVisible()

      fireEvent.click(
        within(dialog).getByRole('button', { name: copy.alarm.stop }),
      )
      expect(nativeApi.disarmTrip).toHaveBeenCalled()
    })

    it('a native ring after the trip ended is ignored', async () => {
      const { nativeApi } = renderApp()
      tapMap()
      startTrip()
      await act(() => Promise.resolve())
      fireEvent.click(screen.getByRole('button', { name: copy.trip.end }))
      act(() => nativeApi.fireTripAlarm())
      expect(screen.queryByRole('alertdialog')).toBeNull()
    })

    it('says so honestly when the stop was passed between readings', () => {
      const { ride } = renderApp()
      tapMap()
      startTrip()
      // A train with readings 30 s apart (25–37 m/s): none lands inside.
      for (const n of [2250, 1500, 750, -350, -1100]) ride(n, 30)
      expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription(
        copy.alarm.body.passed,
      )
    })

    it('snooze rings again while the trip is on, but not after it ends', () => {
      vi.useFakeTimers()
      const { audio, ride } = renderApp()
      tapMap()
      startTrip()
      for (const n of [900, 290, 280]) ride(n)
      fireEvent.click(screen.getByRole('button', { name: copy.alarm.snooze }))
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(
        screen.getByText(/^Snoozed\. Ringing again in 60 s\.$/),
      ).toBeVisible()

      act(() => vi.advanceTimersByTime(60_000))
      expect(screen.getByRole('alertdialog')).toBeVisible()
      expect(audio.play).toHaveBeenCalledTimes(2)

      // Snooze again, then end the trip: it must stay quiet.
      fireEvent.click(screen.getByRole('button', { name: copy.alarm.snooze }))
      fireEvent.click(screen.getByRole('button', { name: copy.trip.end }))
      act(() => vi.advanceTimersByTime(120_000))
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(audio.play).toHaveBeenCalledTimes(2)
    })

    it('"I\'m getting off" in the snooze line finishes the trip', () => {
      vi.useFakeTimers()
      const { ride } = renderApp()
      tapMap()
      startTrip()
      for (const n of [900, 290, 280]) ride(n)
      fireEvent.click(screen.getByRole('button', { name: copy.alarm.snooze }))
      fireEvent.click(screen.getByRole('button', { name: copy.alarm.stop }))
      expect(card()).toHaveTextContent(copy.trip.ended.title)
    })

    it('"End trip" stops everything without the "Safe travels" screen', () => {
      const { gps } = renderApp()
      tapMap()
      startTrip()
      fireEvent.click(screen.getByRole('button', { name: copy.trip.end }))
      expect(gps.running).toBe(false)
      expect(screen.queryByText(copy.trip.ended.title)).toBeNull()
      expect(
        screen.getByRole('button', { name: copy.trip.start }),
      ).toBeEnabled()
    })

    it('tells you when the trip starts at the stop', () => {
      const { ride } = renderApp()
      tapMap()
      startTrip()
      ride(50)
      expect(
        screen.getByText(copy.trip.startedNear(copy.trip.yourStop)),
      ).toBeInTheDocument()
      expect(screen.queryByRole('alertdialog')).toBeNull()
    })

    it('shows the intro only once, ever', () => {
      const settingsStore = createMemoryStore()
      const first = renderApp({ settingsStore })
      tapMap()
      startTrip()
      fireEvent.click(screen.getByRole('button', { name: copy.trip.end }))
      first.unmount()

      renderApp({ settingsStore })
      tapMap()
      fireEvent.click(screen.getByRole('button', { name: copy.trip.start }))
      expect(
        screen.queryByRole('dialog', { name: copy.tripIntro.title }),
      ).toBeNull()
    })

    it('"Not now" on the intro starts nothing and asks again next time', () => {
      const { gps } = renderApp()
      tapMap()
      fireEvent.click(screen.getByRole('button', { name: copy.trip.start }))
      fireEvent.click(
        screen.getByRole('button', { name: copy.tripIntro.cancel }),
      )
      expect(gps.provider.start).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('button', { name: copy.trip.start }))
      expect(
        screen.getByRole('dialog', { name: copy.tripIntro.title }),
      ).toBeVisible()
    })

    it('makes the app behind a dialog unreachable (inert)', () => {
      renderApp()
      tapMap()
      fireEvent.click(screen.getByRole('button', { name: copy.trip.start }))
      expect(
        screen
          .getByRole('heading', { level: 1, name: 'Gising' })
          .closest('[inert]'),
      ).not.toBeNull()
      fireEvent.click(
        screen.getByRole('button', { name: copy.tripIntro.cancel }),
      )
      expect(document.querySelector('[inert]')).toBeNull()
    })

    it('announces milestones for screen readers on the way in', () => {
      const { ride } = renderApp()
      tapMap()
      startTrip()
      const live = () => screen.getByTestId('trip-announcer').textContent
      ride(1200)
      expect(live()).toBe('')
      ride(950)
      expect(live()).toBe('1 km to your stop')
      ride(600)
      ride(480)
      expect(live()).toBe('500 m to your stop')
    })

    it('records nothing unless the rider opts in', () => {
      const { ride } = renderApp()
      tapMap()
      startTrip()
      expect(screen.queryByText(copy.record.recording)).toBeNull()
      for (const n of [900, 290, 280]) ride(n)
      fireEvent.click(screen.getByRole('button', { name: copy.alarm.stop }))
      expect(
        screen.queryByRole('button', { name: copy.record.download }),
      ).toBeNull()
    })

    it('opt-in ride log (in Settings): records the trip, then downloads or discards it', () => {
      const createObjectURL = vi.fn((_blob: Blob) => 'blob:ride')
      Object.defineProperty(URL, 'createObjectURL', {
        value: createObjectURL,
        configurable: true,
      })
      Object.defineProperty(URL, 'revokeObjectURL', {
        value: vi.fn(),
        configurable: true,
      })
      const downloads: string[] = []
      const click = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(function (this: HTMLAnchorElement) {
          downloads.push(this.download)
        })

      try {
        const { ride } = renderApp()
        fireEvent.click(
          within(openSettings()).getByRole('switch', {
            name: copy.record.label,
          }),
        )
        closeSettings()
        tapMap()
        startTrip()
        expect(screen.getByText(copy.record.recording)).toBeInTheDocument()
        // Can't change it mid-trip.
        expect(
          within(openSettings()).getByRole('switch', {
            name: copy.record.label,
          }),
        ).toBeDisabled()
        closeSettings()

        for (const n of [900, 800, 290, 280]) ride(n)
        fireEvent.click(screen.getByRole('button', { name: copy.alarm.stop }))

        expect(screen.getByText(copy.record.ready(4, 1))).toBeInTheDocument()
        fireEvent.click(
          screen.getByRole('button', { name: copy.record.download }),
        )
        expect(downloads).toHaveLength(1)
        expect(downloads[0]).toMatch(
          /^gising-ride-\d{4}-\d{2}-\d{2}-\d{4}\.json$/,
        )
        expect(createObjectURL.mock.calls[0]![0].type).toBe('application/json')

        fireEvent.click(
          screen.getByRole('button', { name: copy.record.discard }),
        )
        expect(screen.queryByText(copy.record.ready(4, 1))).toBeNull()
      } finally {
        click.mockRestore()
      }
    })

    it('remembers the distance and sound for next time', () => {
      const settingsStore = createMemoryStore()
      const first = renderApp({ settingsStore })
      const settings = openSettings()
      fireEvent.change(
        within(settings).getByRole('slider', { name: copy.radius.label }),
        { target: { value: '650' } },
      )
      fireEvent.click(within(settings).getByRole('radio', { name: 'Bell' }))
      expect(settingsStore.read(SETTINGS_KEY)).toEqual({
        radiusM: 650,
        ringtoneId: 'bell',
        introSeen: false,
        batteryTipDismissed: false,
      })
      first.unmount()

      renderApp({ settingsStore })
      tapMap()
      // A custom distance shows up as its own chip.
      expect(
        within(card()).getByRole('button', { name: '650 m' }),
      ).toHaveAttribute('aria-pressed', 'true')
      expect(
        within(openSettings()).getByRole('radio', { name: 'Bell' }),
      ).toHaveAttribute('aria-checked', 'true')
    })
  })

  describe('settings', () => {
    it('opens full screen, and Back returns to the map', () => {
      renderApp()
      const settings = openSettings()
      expect(
        screen.getByRole('button', { name: copy.settings.back }),
      ).toHaveFocus()
      expect(
        screen
          .getByRole('heading', { level: 1, name: 'Gising' })
          .closest('[inert]'),
      ).not.toBeNull()
      expect(
        within(settings).getByText(copy.settings.version(__APP_VERSION__)),
      ).toBeInTheDocument()

      closeSettings()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(
        screen.getByRole('button', { name: copy.settings.open }),
      ).toHaveFocus()
    })

    it('shows the phone setup, ticked when all is well', async () => {
      renderApp()
      const settings = openSettings()
      const phone = await within(settings).findByRole('region', {
        name: copy.settings.phone,
      })
      expect(within(phone).getAllByText(copy.settings.on)).toHaveLength(3)
      expect(within(phone).queryByRole('button')).toBeNull()
    })

    it('flags an alarm problem on the map, and Fix leads to the right switch', async () => {
      // After the first trip, when Gising has asked for permissions.
      const settingsStore = createMemoryStore()
      settingsStore.write(SETTINGS_KEY, { introSeen: true })
      const { nativeApi } = renderApp({
        settingsStore,
        native: { notificationsGranted: false, fullScreenIntentAllowed: false },
      })
      const warning = await screen.findByText(copy.status.alarmSetup)
      fireEvent.click(
        within(warning.closest('[role="status"]')!).getByRole('button', {
          name: copy.status.fix,
        }),
      )
      const settings = screen.getByRole('dialog', { name: copy.settings.title })
      fireEvent.click(
        within(settings).getByRole('button', {
          name: copy.settings.fixWhat(copy.settings.notifications),
        }),
      )
      expect(nativeApi.openAppSettings).toHaveBeenCalled()
      fireEvent.click(
        within(settings).getByRole('button', {
          name: copy.settings.fixWhat(copy.settings.fullScreen),
        }),
      )
      expect(nativeApi.openFullScreenIntentSettings).toHaveBeenCalled()
    })

    it('suggests unrestricted battery once, after the first trip', async () => {
      const settingsStore = createMemoryStore()
      settingsStore.write(SETTINGS_KEY, { introSeen: true })
      renderApp({ settingsStore, native: { batteryUnrestricted: false } })
      const tip = await screen.findByText(copy.status.batteryTip)
      fireEvent.click(
        within(tip.closest('[role="status"]')!).getByRole('button', {
          name: copy.status.fix,
        }),
      )
      expect(
        screen.getByRole('dialog', { name: copy.settings.title }),
      ).toBeInTheDocument()
      closeSettings()
      expect(screen.queryByText(copy.status.batteryTip)).toBeNull()
      expect(settingsStore.read(SETTINGS_KEY)).toMatchObject({
        batteryTipDismissed: true,
      })
    })

    it('switches to the demo ride', () => {
      const { navigate } = renderApp()
      fireEvent.click(
        within(openSettings()).getByRole('button', {
          name: new RegExp(copy.settings.demo),
        }),
      )
      expect(navigate).toHaveBeenCalledWith('/?sim=edsa&speed=10')
    })

    it('offers the way back to real GPS during a demo ride', () => {
      vi.useFakeTimers()
      const { navigate } = renderApp({
        locationSource: selectLocationSource('?sim'),
      })
      fireEvent.click(
        within(openSettings()).getByRole('button', {
          name: new RegExp(copy.settings.exitDemo),
        }),
      )
      expect(navigate).toHaveBeenCalledWith('/')
    })
  })

  describe('Android back button', () => {
    it('closes Settings, then sends the app to the background', () => {
      const { back } = renderApp()
      openSettings()
      back.press()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(back.backButton.minimize).not.toHaveBeenCalled()
      back.press()
      expect(back.backButton.minimize).toHaveBeenCalledOnce()
    })

    it('closes the first-trip intro without starting', () => {
      const { back, gps } = renderApp()
      tapMap()
      fireEvent.click(screen.getByRole('button', { name: copy.trip.start }))
      back.press()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(gps.provider.start).not.toHaveBeenCalled()
    })

    it('never ends a trip or silences a ringing alarm', () => {
      const { back, ride } = renderApp()
      tapMap()
      startTrip()
      back.press()
      expect(back.backButton.minimize).toHaveBeenCalledOnce()
      expect(screen.getByRole('button', { name: copy.trip.end })).toBeVisible()

      for (const n of [900, 290, 280]) ride(n)
      back.press()
      expect(screen.getByRole('alertdialog')).toBeVisible()
      expect(back.backButton.minimize).toHaveBeenCalledOnce()
    })
  })

  describe('in the browser preview', () => {
    function renderPreview() {
      vi.useFakeTimers()
      render(
        <App
          locationSource={selectLocationSource('', { mode: 'preview' })}
          audio={createFakeAudio().audio}
          vibration={createFakeVibration()}
          settingsStore={createMemoryStore()}
          mode="preview"
        />,
      )
    }

    it('says it is a preview and links to the Android app', () => {
      renderPreview()
      expect(screen.getByText(copy.preview.banner)).toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: copy.preview.getApp }),
      ).toHaveAttribute(
        'href',
        'https://github.com/Lorredo/gising/releases/latest',
      )
    })

    it('always plays the demo ride, with no way out of it', () => {
      renderPreview()
      expect(
        screen.getByRole('region', { name: copy.sim.label }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: copy.sim.exit })).toBeNull()
      const settings = openSettings()
      expect(
        within(settings).queryByRole('region', { name: copy.settings.tryIt }),
      ).toBeNull()
      expect(
        within(settings).queryByRole('region', { name: copy.settings.phone }),
      ).toBeNull()
    })

    it('starts the trip straight away (no intro, no Android wording)', () => {
      renderPreview()
      fireEvent.click(
        screen.getByRole('button', { name: copy.sim.useStop('Ayala') }),
      )
      fireEvent.click(screen.getByRole('button', { name: copy.trip.start }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(card()).toHaveTextContent(copy.trip.watchingPreview)
    })
  })
})

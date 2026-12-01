<p align="center">
  <img src="public/icons/icon-192.png" alt="" width="96" height="96" />
</p>

<h1 align="center">Para Po</h1>

<p align="center"><strong>Your stop, never missed.</strong></p>

<p align="center">
  A destination alarm for jeepney, bus and train commuters in the Philippines:<br />
  an installable web app (PWA), and an Android app that keeps working with the screen locked.
</p>

<p align="center">
  <a href="https://para-po-alpha.vercel.app/"><strong>Open the app</strong></a> ·
  <a href="https://para-po-alpha.vercel.app/?sim=edsa&speed=10"><strong>Try a demo ride</strong></a> (no travel needed) ·
  <a href="https://github.com/Lorredo/para-po/releases/latest"><strong>Android app (APK)</strong></a> ·
  <a href="docs/PLAN.md">Build plan &amp; decisions</a>
</p>

<p align="center">
  <a href="https://github.com/Lorredo/para-po/actions/workflows/ci.yml"><img src="https://github.com/Lorredo/para-po/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
</p>

---

## The name

In a jeepney there is no bell and no button. When you want to get off, you call out to the driver: **"Para po!"**, which means _"Stop here, please!"_ The "po" makes it polite.

Doze off, get lost in your phone, or ride a route you don't know, and you miss the moment to say it. Para Po says it for you: pick your stop, start the trip, and it rings when you're close.

## Demo

<p align="center">
  <img src="docs/demo.gif" alt="A demo ride down EDSA: the stop is set to Ayala, the trip starts, the map follows the rider, and the full-screen 'Para po!' alarm appears near Ayala." width="300" />
</p>

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/1-plan.png" alt="Planning screen with the map of Metro Manila and the trip panel" width="200" /><br />Plan</td>
    <td align="center"><img src="docs/screenshots/2-search.png" alt="Search results for 'Ayala MRT', labelled Train station and Mall" width="200" /><br />Search</td>
    <td align="center"><img src="docs/screenshots/3-first-trip.png" alt="First-trip sheet explaining to keep the app open and the volume up" width="200" /><br />First trip</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/4-on-the-way.png" alt="Trip in progress: the rider's blue dot, the stop and its alert circle, 1.1 km to go" width="200" /><br />On the way</td>
    <td align="center"><img src="docs/screenshots/5-para-po.png" alt="Full-screen red alarm: Para po! You're near your stop." width="200" /><br />Para po!</td>
    <td align="center"><img src="docs/screenshots/6-safe-travels.png" alt="Trip finished card: Ingat! Safe travels." width="200" /><br />Ingat!</td>
  </tr>
</table>

## What it does

- **Set your stop** by searching ("Cubao", "Ayala MRT") or tapping the map, then choose how close to be warned (100 m to 2 km).
- **One tap starts the trip.** It unlocks sound, keeps the screen on and starts GPS. The tap matters because browsers only allow sound after a user gesture.
- **It rings by itself** when you're within range, with sound that builds up, vibration on Android, and a full-screen alarm you can hit with a thumb in a moving jeepney. **Snooze 1 min** or **I'm getting off**.
- **It's honest when it's unsure:** if a fast train skipped past between GPS readings, it says _"You may have just passed your stop"_.
- **Installable and offline-capable:** add it to your home screen; once a trip has started, GPS and the alarm need no internet.
- **A demo ride** replays a trip down EDSA at up to 50× speed, so anyone can try the whole flow from a desk.

## Android app

The website can't run with the screen locked; browsers pause it. The Android app can: it tracks your trip in the background and rings like a clock alarm, at alarm volume (even on silent), waking the screen to show "Para po!" over the lock screen.

<p align="center">
  <img src="docs/screenshots/android-alarm-lock-screen.png" alt="Android: the Para po! alarm shown over the lock screen after waking the screen by itself" width="240" />
</p>

**Install** (free, not on Google Play):

1. On your Android phone, open the [latest release](https://github.com/Lorredo/para-po/releases/latest) and download `para-po-<version>.apk`.
2. Open it. If asked, allow your browser or Files app to "install unknown apps".
3. Open Para Po. On the first trip, allow **location** and **notifications**.
4. If Para Po asks, allow **full-screen notifications** (so the alarm can wake the screen), and set its **battery** use to **Unrestricted**. On Samsung, also keep it out of _Sleeping apps_.

You can then lock your phone during the ride. Don't swipe Para Po away from your recent apps until your stop: that stops it, like any app. It can't work with the phone switched off.

The app is the same code as the website, wrapped with [Capacitor](https://capacitorjs.com/). Only three things are native: background location (a foreground service with a persistent "Para Po is watching for your stop" notification), the alarm (`MediaPlayer` with alarm audio, vibration, and a full-screen notification), and a few permission checks.

## How it works

```mermaid
flowchart LR
  UI[React UI] -->|Start trip| Trip[useTrip]
  Trip --> Loc[LocationProvider<br/>real GPS or demo ride]
  Trip --> Wake[Screen wake lock]
  Loc -->|each reading| Geo[evaluateGeofence<br/>pure, 100% tested]
  Geo -->|arrived / passed| Alarm[useAlarm<br/>Web Audio + vibration]
  Alarm --> UI
```

**Deciding when to ring** is a pure function (`src/lib/geo/geofence.ts`) that takes each GPS reading and returns a new state, plus an event when it's time:

| Rule                                                                                           | Why                                                                                  |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Ignore readings worse than ±150 m, older than 15 s, out of order, or implying more than 60 m/s | GPS glitches near tall buildings must not ring the alarm or set up a false one later |
| **Arrived:** 2 readings in a row inside the radius                                             | One bad reading can't trigger it                                                     |
| **Passed:** the line between readings came within radius + GPS accuracy, then you moved away   | A train with readings 30 s apart can skip the circle entirely                        |
| **Started near:** the trip began at the stop                                                   | Nothing rings until you've moved away and come back                                  |

A sweep of 48 combinations (speed × reading gap × radius) checks it **never stays silent** on a ride through the stop, and never rings for a road passing 450 m away.

## Limitations and trade-offs

A web app can't do everything a native app can. These are the limits that matter for an alarm, and how Para Po handles each. The first two rows are why the Android app exists.

| Limitation                                                                                    | What Para Po does                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **No background tracking.** Browsers pause web apps when the screen locks or you switch apps. | Website: keeps the screen on (Screen Wake Lock API), explains this before the first trip, re-acquires the lock when you come back, and tells you how long it was in the background. **Android app: tracks with the screen locked.** |
| **Sound needs a tap first** (autoplay rules).                                                 | The Start trip tap unlocks audio; sounds are generated with Web Audio, so there's nothing to download.                                                                                                                              |
| **Web pages can't set the volume.**                                                           | A **Test alarm** button and a "turn your volume up" reminder.                                                                                                                                                                       |
| **iPhone: no vibration, no install prompt;** the silent switch can mute web audio.            | Add to Home Screen instructions; asks Safari 17+ to play through the silent switch.                                                                                                                                                 |
| **GPS is rough** in city canyons, covered stations and tunnels.                               | Accuracy shown on screen; unreliable readings ignored; lost-signal and 30 s watchdog warnings; tracking continues through dropouts.                                                                                                 |
| **Map tiles need internet.**                                                                  | Deliberately not cached for offline use, per OpenStreetMap's tile policy. The trip itself works offline.                                                                                                                            |
| **Place search is limited** to what OpenStreetMap knows (many jeepney stops aren't mapped).   | Tap the map instead. "Ayala MRT"-style queries are rewritten to "ayala station", because the raw query matches the rail line.                                                                                                       |
| **Keeping the screen on uses battery.**                                                       | One trip at a time; GPS and the wake lock stop the moment the trip ends.                                                                                                                                                            |

## Website vs Android app

|                              | Website (PWA)                               | Android app                                                    |
| ---------------------------- | ------------------------------------------- | -------------------------------------------------------------- |
| Rings with the screen locked | No: the screen must stay on                 | **Yes**, at alarm volume, and wakes the screen                 |
| Background location          | No                                          | **Yes** (location foreground service)                          |
| Rings in silent mode         | Plays at media volume                       | **Yes** (`USAGE_ALARM`, like a clock alarm)                    |
| Install                      | A link, optionally added to the home screen | An APK from GitHub (Google Play later: $25 one-time)           |
| Updates                      | Instant, on every deploy                    | Download a new APK                                             |
| Works on                     | Any modern phone browser, including iPhone  | Android 7+                                                     |
| Cost to ship                 | $0                                          | $0 (iOS would need Apple's $99/year program, so it's web-only) |

Both are built from one codebase. Location sits behind a `LocationProvider` interface with three implementations (browser GPS, Android foreground service, and the demo ride), and the alarm behind an `AlarmAudio` interface (Web Audio, or the native alarm). The "when to ring" logic and every screen are shared.

## Engineering notes

Things found and fixed by testing; each is in the [decisions log](docs/PLAN.md#decisions-log):

- **Tunnels would have stopped tracking.** Browsers report "position unavailable" briefly and keep going; treating it as fatal would have quit at the first underpass. An end-to-end test caught it.
- **One GPS glitch could cause a false alarm later.** Found while writing the geofence tests first; fixed with a speed sanity check that can't get stuck if the _first_ reading was the bad one.
- **The demo ride would never have rung.** At 10× it looked like 110 m/s to the glitch filter; demo readings now carry a simulated clock.
- **"Ayala MRT" found the wrong place.** Real search results matched the rail line near TriNoma; commuter shorthand is now rewritten.
- **A config typo silently blocked a deploy.** A unit test now validates `vercel.json` the way Vercel does, and was checked against the broken file.
- **On small phones the demo controls covered the map.** Caught in an iPhone SE screenshot after a short-screen test passed; the test now covers a running trip.
- **Android silently refused to wake the screen.** The alarm notification was being auto-grouped with the trip notification, which marked it `SILENT`, and Android won't launch a full-screen intent for a silent notification. Found by reading `dumpsys notification` on an emulator; the alarm now has its own notification group.
- **The website's alarm was too quiet for a locked phone.** In the Android app's WebView, Web Audio plays as _media_, at media volume. The native alarm uses alarm audio, so it rings on silent.
- **Screen-off testing without travelling.** In the Android app, the demo ride also runs the location foreground service, so the whole screen-locked path (tracking, ringing, waking) can be tested on an emulator with `adb`.

## Testing

| Layer                                                | What                                                                                                                                                                                                                                                            |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (Vitest)                                        | ~380 tests: geometry, geofence, rate-limited geocoder, location providers (browser, Android, demo), audio scheduling with a fake `AudioContext`, the native alarm adapter, ringtone rendering, wake lock, hooks and full App flows                              |
| Coverage gate                                        | 100% statements/branches/functions/lines on `src/lib/geo` (the "when to ring" logic), enforced                                                                                                                                                                  |
| End-to-end (Playwright, Pixel 7 and iPhone SE sizes) | Emulated GPS walking into the radius, the demo ride ringing at Ayala, real Web Audio and vibration calls, search, follow mode                                                                                                                                   |
| Production build                                     | Manifest and icons, Chrome's own installability check, service worker control, opening with the network off                                                                                                                                                     |
| Accessibility                                        | axe-core (WCAG 2.1 A/AA) on the start, first-trip, trip and alarm screens: zero violations                                                                                                                                                                      |
| Real rides                                           | The opt-in ride recorder saves a trip; recordings in `tests/fixtures/rides/` are replayed through the geofence on every run                                                                                                                                     |
| Android                                              | CI builds the APK on every push. On an Android 16 emulator, with the ringer on silent: a demo ride with the screen asleep kept tracking, rang as `USAGE_ALARM`, woke the screen and showed the alarm over the lock screen; "I'm getting off" stopped everything |

Network calls to OpenStreetMap and Nominatim are always mocked or blocked in tests.

### Device compatibility

| Feature                      | Android (Chrome)  | iPhone (Safari)                              | Verified on a real device                                      |
| ---------------------------- | ----------------- | -------------------------------------------- | -------------------------------------------------------------- |
| GPS while on screen          | ✅                | ✅                                           | Demo ride confirmed by the owner; real-ride field test pending |
| Alarm sound                  | ✅                | ✅ (Safari 17+ ignores the silent switch)    | Test alarm confirmed by the owner                              |
| Vibration                    | ✅                | ❌ not available to websites                 | Pending                                                        |
| Keep screen on               | ✅                | ✅ Safari 16.4+ (home-screen app: iOS 18.4+) | Pending                                                        |
| Install                      | ✅ Install button | ✅ Share › Add to Home Screen                | Pending                                                        |
| Works offline                | ✅                | ✅                                           | Pending                                                        |
| Works with the screen locked | Android app only  | ❌ (web only)                                | Android 16 emulator ✅; Samsung phone pending                  |

The first three columns reflect what each platform supports. The last column only lists what has been tried on real hardware.

## Run it locally

Requires Node 22+.

```bash
npm install
npm run dev          # http://localhost:5173 (add ?sim for the demo ride)
npm test             # unit tests
npm run coverage     # unit tests + the 100% gate on src/lib/geo
npm run test:e2e     # Playwright (installs nothing; run `npx playwright install chromium` once)
npm run build        # type-check and build, including the service worker
npm run media        # regenerate the screenshots and demo GIF

# Android (needs Android Studio; uses its bundled JDK 21)
npm run android:apk      # debug APK: android/app/build/outputs/apk/debug/
npm run android:release  # signed release APK (signing key kept outside the repo)
npm run ringtones        # re-render the alarm sounds for Android
npm run icons            # re-render web and Android icons
```

Geolocation needs a secure context. On an Android phone over USB, `adb reverse tcp:5173 tcp:5173` lets the phone use `localhost`.

## Privacy

There's no backend. Your location stays on your phone and is never uploaded. Search text goes to OpenStreetMap's Nominatim service, and map tiles come from OpenStreetMap's servers, as with any OSM map. The optional ride log stays in memory until you choose to download it.

## Built with

[React](https://react.dev/) · [TypeScript](https://www.typescriptlang.org/) · [Vite](https://vite.dev/) · [Leaflet](https://leafletjs.com/) · [Tailwind CSS](https://tailwindcss.com/) · [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) · [Vitest](https://vitest.dev/) · [Playwright](https://playwright.dev/) · [axe-core](https://github.com/dequelabs/axe-core) · hosted on [Vercel](https://vercel.com/)

## Credits

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the ODbL. Search by [Nominatim](https://nominatim.org/).
- [Leaflet](https://leafletjs.com/) (BSD-2-Clause).
- [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) (SIL Open Font License).
- The alarm tones are original, synthesised in code.

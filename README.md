<p align="center">
  <img src="public/icons/icon-192.png" alt="" width="96" height="96" />
</p>

<h1 align="center">Gising</h1>

<p align="center"><strong>Your stop, never missed.</strong></p>

<p align="center">
  An Android destination alarm for jeepney, bus and train commuters in the Philippines.<br />
  It keeps watching with your phone locked, and rings like a clock alarm when you're close.
</p>

<p align="center">
  <a href="https://github.com/Lorredo/gising/releases/latest"><strong>Download for Android (APK)</strong></a> ·
  <a href="https://gising.vercel.app/"><strong>Try it in your browser</strong></a> (a preview that plays a demo ride) ·
  <a href="docs/PLAN.md">Build plan &amp; decisions</a>
</p>

<p align="center">
  <a href="https://github.com/Lorredo/gising/actions/workflows/ci.yml"><img src="https://github.com/Lorredo/gising/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
</p>

---

## The name

**Gising** is Filipino for _"Wake up!"_ It's what a seatmate says when you've dozed off on the bus and your stop is coming up.

Doze off, get lost in your phone, or ride a route you don't know, and you miss your stop. Gising is that seatmate: pick your stop, start the trip, put your phone away, and it wakes you when you're close.

Until version 1.4.0 it was called **Para Po**, after what you call out to a jeepney driver when you want to get off: _"Para po!"_ ("Stop here, please!").

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/1-plan.png" alt="The map of Metro Manila in grey, a search bar at the top, and a card asking 'Where are you getting off?'" width="200" /><br />Plan</td>
    <td align="center"><img src="docs/screenshots/2-search.png" alt="Searching 'Ayala MRT' finds Ayala, labelled Train station" width="200" /><br />Search</td>
    <td align="center"><img src="docs/screenshots/3-stop.png" alt="Ayala set as the stop, with its amber alert circle, distance chips (300 m, 500 m, 1 km) and an amber Start trip button" width="200" /><br />Set your stop</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/4-on-the-way.png" alt="A demo ride in progress: the blue dot nearing the amber stop at Ayala, 450 m to go, 'Watching. You can lock your phone', and an End trip button" width="200" /><br />On the way</td>
    <td align="center"><img src="docs/screenshots/5-gising.png" alt="The full-screen amber alarm after waking a locked phone: Gising! You're near your stop. Ayala, 260 m away" width="200" /><br />Gising! (woke a locked phone)</td>
    <td align="center"><img src="docs/screenshots/6-settings.png" alt="Settings: alarm sound list, Test alarm, alert distance slider, and phone setup with notifications, full-screen alarm and battery all on" width="200" /><br />Settings</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/7-safe-travels.png" alt="Trip finished: Ingat! Safe travels. Plan another trip" width="200" /><br />Ingat!</td>
    <td align="center"><img src="docs/screenshots/8-dark-stop.png" alt="Dark mode: the map in near-black with the amber stop and its alert circle at Ayala" width="200" /><br />Dark mode</td>
    <td align="center"><img src="docs/screenshots/9-dark-settings.png" alt="Settings in dark mode" width="200" /><br />Dark mode</td>
  </tr>
</table>

<p align="center">
  <img src="docs/demo.gif" alt="The browser preview: the stop is set to Ayala, the trip starts, the map follows the demo rider down EDSA, and the amber 'Gising!' alarm appears near Ayala." width="280" /><br />
  <em>The browser preview playing the demo ride.</em>
</p>

## What it does

- **Set your stop** by searching ("Cubao", "Ayala MRT") or tapping the map, then pick how early to be warned: 300 m, 500 m or 1 km (any distance from 100 m to 2 km in Settings).
- **Start the trip and lock your phone.** Gising keeps tracking in the background, as a location foreground service.
- **It rings by itself** when you're close: at alarm volume, even on silent, with vibration. It wakes the screen and shows a full-screen alarm you can hit with a thumb in a moving jeepney: **I'm getting off** or **Snooze 1 min**.
- **It's honest when it's unsure:** if a fast train skipped past between GPS readings, it says _"You may have just passed your stop"_.
- **Checks its own setup:** if notifications, full-screen alarms or battery settings would stop it ringing, it says so, with a button straight to the right Android setting.
- **A demo ride** replays a trip down EDSA at up to 50× speed, so anyone can try the whole flow from a desk, with the screen locked too.

## Install on Android

Free, not on Google Play.

1. On your Android phone (Android 7 or newer), open the [latest release](https://github.com/Lorredo/gising/releases/latest) and download `gising-<version>.apk` (about 45 MB, most of it the offline map).
2. Open it. If asked, allow your browser or Files app to "install unknown apps".
3. On the first trip, allow **location** and **notifications**.
4. In **Settings › Phone setup**, tap **Fix** on anything not ticked: full-screen alarms (so the alarm can wake the screen) and unrestricted battery. On Samsung, also keep Gising out of _Sleeping apps_.

Lock your phone during the ride if you like. Don't swipe Gising away from your recent apps until your stop: that stops it, like any app. It can't work with the phone switched off.

**The browser preview** at [gising.vercel.app](https://gising.vercel.app/) is the same app, playing the demo ride, so you can try it without installing anything. It can't track real trips: browsers pause pages when the screen locks, which is exactly what an alarm can't afford.

## Design

Minimal, so it can be used half-asleep on a crowded bus:

- **A map and one card.** The card has one job per moment: say how to set a stop, confirm the stop and start, show how far is left, or say "Ingat!". Everything else (sound, distance, phone setup, testing tools) lives in Settings.
- **One status line, not a stack of banners.** A pure function (`src/features/status/pickStatus.ts`) picks the single most important thing to say: a snoozed alarm, blocked location, an alarm-setup problem, weak GPS, and so on.
- **Greys plus one colour.** Amber (from the app icon) is used only for what matters: the stop, its alert zone, the main button and the alarm. The map is Protomaps' own grey style (black in dark mode), so the stop stands out and the labels stay sharp.
- **Light and dark** follow the phone. Colours are design tokens (`src/index.css`) with both themes, and the main screens pass an automated accessibility audit in both.

## How it works

```mermaid
flowchart LR
  UI[React UI] -->|Start trip| Trip[useTrip]
  Trip --> Loc[LocationProvider<br/>foreground service or demo ride]
  Loc -->|each reading| Geo[evaluateGeofence<br/>pure, 100% tested]
  Geo -->|arrived / passed| Alarm[useAlarm]
  Alarm --> Native[Native alarm<br/>alarm volume, wakes the screen]
  Alarm --> UI
```

The app is a React app wrapped with [Capacitor](https://capacitorjs.com/). Only three things are native:

- **Background location:** a foreground service with a persistent "Gising is watching for your stop" notification ([`@capacitor-community/background-geolocation`](https://github.com/capacitor-community/background-geolocation)).
- **The alarm:** about 200 lines of Java (`ParaPoPlugin`): `MediaPlayer` with alarm audio (`USAGE_ALARM`, so it rings on silent), an 8-second crescendo, vibration, and a full-screen notification that wakes the screen and shows Gising over the lock screen.
- **Permission checks**, and the Android back button.

**The map** is a [Protomaps](https://protomaps.com) vector basemap: OpenStreetMap data for Mega Manila packed into one 38 MB [PMTiles](https://docs.protomaps.com/pmtiles/) file. There's no tile server. [MapLibre GL JS](https://maplibre.org/) reads just the pieces it needs from the file with HTTP range requests. The app carries the file inside the APK, so the map works with no signal; the website serves its own copy. `scripts/tiles/extract.mjs` cuts the area out of Protomaps' daily planet build and checks the result tile by tile ([how to refresh it](scripts/tiles/README.md)).

**Deciding when to ring** is a pure function (`src/lib/geo/geofence.ts`) that takes each GPS reading and returns a new state, plus an event when it's time:

| Rule                                                                                           | Why                                                                                  |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Ignore readings worse than ±150 m, older than 15 s, out of order, or implying more than 60 m/s | GPS glitches near tall buildings must not ring the alarm or set up a false one later |
| **Arrived:** 2 readings in a row inside the radius                                             | One bad reading can't trigger it                                                     |
| **Passed:** the line between readings came within radius + GPS accuracy, then you moved away   | A train with readings 30 s apart can skip the circle entirely                        |
| **Started near:** the trip began at the stop                                                   | Nothing rings until you've moved away and come back                                  |

A sweep of 48 combinations (speed × reading gap × radius) checks it **never stays silent** on a ride through the stop, and never rings for a road passing 450 m away.

## Limitations and trade-offs

| Limitation                                                                                                                   | What Gising does                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Android can still stop it:** swiping it away, force-stopping it, or aggressive battery savers (Samsung's "Sleeping apps"). | The first-trip sheet says not to swipe it away; Settings › Phone setup checks battery and permission state, with buttons to the right Android settings. |
| **No iPhone app.** iOS needs Apple's $99/year developer program, and a web app can't run with the screen locked.             | The browser preview works on iPhone, as a demo.                                                                                                         |
| **Not on Google Play** (yet; it costs $25 one-time).                                                                         | A signed APK on GitHub Releases. Updates are signed with the same key, so they install over the old version.                                            |
| **GPS is rough** in city canyons, covered stations and tunnels.                                                              | Unreliable readings are ignored; lost-signal and 30 s watchdog warnings; tracking continues through dropouts.                                           |
| **Apps can't set the volume** the alarm plays at.                                                                            | It plays on the alarm stream (the volume your clock alarm uses), and **Test alarm** lets you check it before a ride.                                    |
| **The street map covers Mega Manila only** (NCR, Bulacan, Rizal, Cavite, Laguna).                                            | Inside it the map works offline; outside it the map is blank and the card says so. The stop, circle and alarm work anywhere.                            |
| **Place search is limited** to what OpenStreetMap knows (many jeepney stops aren't mapped).                                  | Tap the map instead. "Ayala MRT"-style queries are rewritten to "ayala station", because the raw query matches the rail line.                           |

## Android app vs browser preview

|                              | Android app                                    | Browser preview                      |
| ---------------------------- | ---------------------------------------------- | ------------------------------------ |
| Real trips                   | **Yes**, with real GPS                         | No: plays the demo ride only         |
| Rings with the screen locked | **Yes**, at alarm volume, and wakes the screen | No                                   |
| Rings in silent mode         | **Yes** (`USAGE_ALARM`, like a clock alarm)    | Plays at media volume                |
| Get it                       | An APK from GitHub Releases                    | A link                               |
| Works on                     | Android 7+                                     | Any modern browser, including iPhone |

Both are built from one codebase. Location sits behind a `LocationProvider` interface (the Android foreground service, or the demo ride), and the alarm behind an `AlarmAudio` interface (the native alarm, or Web Audio). The "when to ring" logic and every screen are shared.

Gising (then called Para Po) started as an installable web app (PWA). It became Android-first because an alarm that only works with the screen on isn't much of an alarm. The website now ships a service worker that removes itself, so phones that installed the old PWA load the current preview instead of a stale cached copy.

## Engineering notes

Things found and fixed by testing; each is in the [decisions log](docs/PLAN.md#decisions-log):

- **One GPS glitch could cause a false alarm later.** Found while writing the geofence tests first; fixed with a speed sanity check that can't get stuck if the _first_ reading was the bad one.
- **Tunnels would have stopped tracking.** Location briefly reports "position unavailable" and keeps going; treating it as fatal would have quit at the first underpass.
- **The demo ride would never have rung.** At 10× it looked like 110 m/s to the glitch filter; demo readings now carry a simulated clock.
- **"Ayala MRT" found the wrong place.** Real search results matched the rail line near TriNoma; commuter shorthand is now rewritten.
- **Android silently refused to wake the screen.** The alarm notification was auto-grouped with the trip notification, which marked it `SILENT`, and Android won't launch a full-screen intent for a silent notification. Found by reading `dumpsys notification` on an emulator; the alarm now has its own notification group.
- **The alarm was too quiet for a locked phone.** In a WebView, Web Audio plays as _media_. The native alarm uses the alarm stream, so it rings on silent.
- **A stale warning after allowing notifications.** The system permission dialog doesn't send the app to the background, so the "re-check when visible" logic never ran. Gising now re-checks right after the dialog. Found on the emulator.
- **The map flew back to where the ride started** when the card changed height at the end of a trip, re-applying an old "centre here" request. Re-framing for layout changes now only applies to a request made moments ago.
- **No map credit offline.** MapLibre only shows a map source's credit after the source loads, so with no signal the OpenStreetMap credit would vanish. It's now always shown.
- **The WebView couldn't read a map file inside the APK.** Capacitor's local server answers a range request with the rest of the file ([capacitor#8371](https://github.com/ionic-team/capacitor/issues/8371)), which breaks a 38 MB map read in pieces. A small native plugin reads the pieces instead: offset and length in, bytes out. The file is stored uncompressed in the APK, so it's read in place and never unpacked.
- **Picking a search result hid the stop under the search bar.** The map framed the stop while the keyboard was still open, then grew when it closed. A just-picked stop is now re-framed when the map changes size. Found on the emulator.
- **Screen-off testing without travelling.** In the app, the demo ride also runs the location foreground service, so the whole locked-screen path (tracking, ringing, waking) can be tested on an emulator with `adb`.
- **It didn't ring with the screen off on a real phone** (1.4.1). GPS kept coming from the native service, but the stop check lived in the WebView's JavaScript, which barely runs once the CPU deep-sleeps. The emulator never sleeps, so every test passed. Gising now holds a wake lock during a trip, and a simple native stop check rings even if the WebView is asleep. Proved on an emulator by freezing the WebView's process with the screen off.
- **A config typo silently blocked a deploy.** A unit test now validates `vercel.json` the way Vercel does.

## Testing

| Layer                                                | What                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (Vitest)                                        | ~355 tests: geometry, geofence, the status picker, rate-limited geocoder, location providers (Android, demo), audio scheduling with a fake `AudioContext`, the native alarm adapter, ringtone rendering, UI components, and full App flows with a fake Android plugin and back button |
| Coverage gate                                        | 100% statements/branches/functions/lines on `src/lib/geo` (the "when to ring" logic), enforced                                                                                                                                                                                        |
| End-to-end (Playwright, Pixel 7 and iPhone SE sizes) | The demo ride ringing at Ayala, snooze, follow mode, search, real Web Audio, the layout on short screens                                                                                                                                                                              |
| Accessibility                                        | axe-core (WCAG 2.1 A/AA) on every screen (start, stop set, trip, Settings, alarm) in light and dark mode: zero violations                                                                                                                                                             |
| Production build                                     | An old PWA install (cached files and a registered service worker) cleans itself up                                                                                                                                                                                                    |
| Real rides                                           | The opt-in ride recorder saves a trip; any recording in `tests/fixtures/rides/` is replayed through the geofence on every run (the first real ride is still to come)                                                                                                                  |
| Android                                              | CI builds the APK on every push. On an Android 16 emulator, with the ringer on silent: a demo ride with the screen locked kept tracking, rang as `USAGE_ALARM`, woke the screen and showed the alarm over the lock screen; "I'm getting off" stopped everything                       |

Network calls to Nominatim and the map file are always mocked or blocked in automated tests.

**Verified on real hardware:** the Android 16 emulator, as above. A field test on a Samsung phone is pending.

## Run it locally

Requires Node 22+.

```bash
npm install
npm run dev          # the browser preview at http://localhost:5173
npm test             # unit tests
npm run coverage     # unit tests + the 100% gate on src/lib/geo
npm run test:e2e     # Playwright (run `npx playwright install chromium` once)
npm run build        # type-check and build the website
npm run media        # re-record the demo GIF

# Android (needs Android Studio; uses its bundled JDK 21)
npm run android:apk      # debug APK: android/app/build/outputs/apk/debug/
npm run android:release  # signed release APK (signing key kept outside the repo)
npm run ringtones        # re-render the alarm sounds for Android
npm run icons            # re-render the icons and splash screens
```

## Privacy

There's no backend. Your location stays on your phone and is never uploaded. Search text goes to OpenStreetMap's Nominatim service. The app has the map built in, so looking at it sends nothing anywhere; the website reads its copy from its own server, not a third-party tile server. The optional ride log stays on your phone until you choose to download it. **Copy diagnostics** (for bug reports) contains no location.

## Built with

[React](https://react.dev/) · [TypeScript](https://www.typescriptlang.org/) · [Vite](https://vite.dev/) · [Capacitor](https://capacitorjs.com/) · [MapLibre GL JS](https://maplibre.org/) · [Protomaps](https://protomaps.com/) · [Tailwind CSS](https://tailwindcss.com/) · [Lucide](https://lucide.dev/) · [Vitest](https://vitest.dev/) · [Playwright](https://playwright.dev/) · [axe-core](https://github.com/dequelabs/axe-core) · the preview is hosted on [Vercel](https://vercel.com/)

## Credits

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the ODbL. Search by [Nominatim](https://nominatim.org/).
- Basemap by [Protomaps](https://github.com/protomaps/basemaps) (BSD-3-Clause code, CC0 design), drawn with [MapLibre GL JS](https://maplibre.org/) (BSD-3-Clause). Map fonts: Noto Sans (OFL); map icons from [tangrams/icons](https://github.com/tangrams/icons) (MIT). [Lucide](https://lucide.dev/) icons (ISC).
- [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) (SIL Open Font License).
- The alarm tones are original, synthesised in code.

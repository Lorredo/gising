# Gising (formerly Para Po): Build Plan

> Your stop, never missed.

This is the living plan for Gising (called Para Po until M14), a web-based destination alarm (PWA) for jeepney, bus and train commuters in the Philippines. It is updated at the end of every milestone.

- **Live:** https://para-po-alpha.vercel.app/
- **Demo ride (no travel needed):** https://para-po-alpha.vercel.app/?sim=edsa&speed=10

## Status

| Milestone                                      | Status                              |
| ---------------------------------------------- | ----------------------------------- |
| M0 Project setup and first deploy              | ✅ Done                             |
| M1 Map, tap to set stop, radius circle         | ✅ Done                             |
| M2 Destination search                          | ✅ Done                             |
| M3 Live location, distance readout, demo ride  | ✅ Done                             |
| M4 Geofence logic ("when to ring"), test-first | ✅ Done                             |
| M5 Audio, vibration and alarm screen           | ✅ Done                             |
| M6 Trip start/stop and screen wake lock        | ✅ Done                             |
| M7 Installable PWA and offline app shell       | ✅ Done                             |
| M8 Resilience and polish                       | ✅ Done                             |
| M9 Real-ride field test and portfolio README   | 🟡 In progress: field test pending  |
| M10 Para Po for Android (Capacitor)            | ✅ Done: Samsung field test pending |
| M11 Android-first, minimalist redesign         | ✅ Done: Samsung field test pending |
| M12 Protomaps map (MapLibre, self-hosted file) | ✅ Done: Samsung check pending      |
| M13 Offline map in the app, new logo           | ✅ Done: Samsung check pending      |
| M14 Renamed to Gising                          | ✅ Done                             |
| M15 Rings with the screen off on a real phone  | ✅ Done: Samsung check pending      |

## Goals and constraints

- **Who it's for:** commuters in Metro Manila, mostly on Android, some on iPhone.
- **Why a web version:** the native version already exists. This one shows the trade-offs between native and web and handles them honestly.
- **Budget:** $0. Free tools and free hosting tiers only.
- **No backend.** Nothing needs a server, and location never leaves the phone.
- **Web limits we design around:**
  - Browsers stop tracking and playing sound when the screen locks, so the app keeps the screen on (Wake Lock API) and says so clearly.
  - Sound only plays after a tap, so "Start trip" also unlocks audio.
  - Geolocation needs HTTPS.
  - iOS Safari has stricter PWA limits than Android Chrome.
- **OpenStreetMap policies:**
  - Map tiles: show attribution and never bulk-download.
  - Nominatim search: at most 1 request per second, no search-as-you-type, cache results.

## Tech stack

| Choice                                    | Why                                                                                                                                      |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Vite 8 + React 19 + TypeScript 7 (strict) | Familiar to reviewers. Core logic stays in plain TypeScript modules with no React imports, so it's easy to test.                         |
| MapLibre GL JS 5 (M12)                    | Draws Protomaps' vector map with WebGL. Replaced Leaflet 1.9 + react-leaflet.                                                            |
| Protomaps basemap (M12)                   | OSM data as one PMTiles file we host ourselves (Mega Manila), read with range requests. Replaced OSM's raster tiles.                     |
| Nominatim                                 | Free place search. Photon is the fallback if we ever need search-as-you-type.                                                            |
| Tailwind CSS v4                           | Mobile-first styling; light/dark design tokens (M11).                                                                                    |
| oxlint + Prettier                         | oxlint is what the current Vite template ships and is much faster than ESLint, so we kept it.                                            |
| Vitest + Testing Library                  | Unit and component tests.                                                                                                                |
| Playwright                                | End-to-end tests of the browser preview on an emulated Pixel 7 (the demo ride drives trips). Tile and search requests are always mocked. |
| vite-plugin-pwa (M7)                      | Was the PWA's manifest and service worker; since M11 it only ships a self-destroying worker for old installs.                            |
| Capacitor 8 (M10)                         | Wraps the same app for Android; native location, alarm and permissions.                                                                  |
| Lucide (M11)                              | Line icons, tree-shaken.                                                                                                                 |
| Vercel (Hobby)                            | Free HTTPS, preview URLs, and custom headers. Deploys automatically from `main`.                                                         |

## Architecture

```
 UI (React) ──actions──▶ App / useTrip (orchestrator) ◀── trip state
                               │
   ┌──────────────┬────────────┼─────────────┬─────────────┐
 LocationProvider  geofence    AlarmAudio    WakeLock      Vibration
 (browser | sim)   (pure)      (M5)          (M6)          (M5)
```

- **`src/lib/geo/`**: pure geometry with no browser APIs. Includes haversine distance, offsets, polylines, closest approach to a segment, formatting, and the geofence evaluator ("when to ring"). Kept at 100% test coverage.
- **`src/services/`**: browser-facing services.
  - `geocoding.ts`: Nominatim client with rate limiting, cache and cancellation.
  - `storage.ts`: safe localStorage.
  - `location/`: location providers.
  - Coming later: audio (M5) and wake lock (M6).
- **`src/features/`**: React hooks that wire services into state, such as `useLocationTracking` and `useGeolocationPermission`.
- **`src/components/`**: UI only.
- **`src/content/copy.ts`**: every user-facing string, ready for a Tagalog/English toggle.

**LocationProvider.** A single interface with two implementations:

- **browser:** real GPS through `watchPosition`;
- **simulated:** replays a route with play/pause, speed and seek.

The rest of the app can't tell which one it's using. That makes testing and the public demo ride possible.

**Planned trip flow (M6).** All of these run inside the Start tap, because browsers only allow sound after a user tap:

1. Unlock and preload the alarm audio.
2. Request a screen wake lock.
3. Start location tracking.

From then on, each GPS fix goes to `geofence.evaluate()` (a pure function). When it returns `ARRIVE`, the app plays the alarm and vibrates. The alarm screen reads "Para po! You're near your stop." with **Snooze 1 min** and **I'm getting off** buttons.

## Milestones

### ✅ M0: Project setup and first deploy

- [x] `para-po` repo: Vite + React + TS, linting, Prettier, Tailwind, Vitest
- [x] Deployed on Vercel over HTTPS, opens on a phone
- [x] Page title, logo and brand colours in place

### ✅ M1: Map and destination

- [x] Leaflet map centred on Metro Manila, OSM attribution visible
- [x] Tap the map to set or move the stop; the pin can also be dragged
- [x] Radius slider (100 m to 2 km, step 50 m, default 300 m) updates the circle live
- [x] Playwright end-to-end tests on a mobile viewport

### ✅ M2: Destination search

- [x] Nominatim search runs on submit only, never as you type
- [x] Results limited to the Philippines and ranked toward Metro Manila
- [x] Requests spaced 1.1 s apart, with a 5 s back-off after HTTP 429; stale requests cancelled
- [x] 50-query cache kept for 7 days in memory and localStorage
- [x] Picking a result sets a named stop and flies the map to frame its radius
- [x] Each result shows its kind (Train station, Bus stop, Mall…)
- [x] Commuter shorthand rewrite: "Ayala MRT" is searched as "ayala station" (see Decisions)

### ✅ M3: Live location

- [x] `LocationProvider` interface with browser and simulated providers (`?sim=edsa&speed=N`)
- [x] Blue dot with accuracy halo; locate/recenter button
- [x] Live straight-line distance to the stop, with GPS accuracy
- [x] Explains before the browser's permission prompt; separate UI for blocked, lost signal, weak signal, insecure page and unsupported browser
- [x] Demo ride controls: play/pause, 1×/10×/50×, progress scrubber, "Set stop: Ayala"

### ✅ M4: Geofence logic (test-first)

- [x] `src/lib/geo/geofence.ts`: a pure `evaluateGeofence(state, fix, destination, config, now)` that returns `{ state, distanceM, accepted, rejectReason?, event? }`
- [x] Ignore readings worse than 150 m accuracy, older than 15 s, out of order, or an impossible jump (over 60 m/s after allowing for GPS error)
- [x] `arrived` after **2 readings in a row** inside the radius
- [x] **`passed`:** the path travelled between readings came within radius + accuracy, then moved away for 2 readings and at least max(accuracy, 30 m) past the closest point. Measured on the line between readings (`segment.ts`), so a fast train that skips the radius is still caught.
- [x] `started-near`: starting within radius + accuracy is flagged; nothing rings until the user has moved clearly away
- [x] Tests written first. They cover: normal approach, GPS noise (25 seeds), edge jitter, glitches, recovering from a bad first reading, inaccurate, stale and out-of-order readings, fast pass-through, grazing the edge, radius changes mid-ride, starting near, and the EDSA demo route.
- [x] **Sweep:** 4 speeds × 4 reading gaps × 3 radii (48 cases) never stay silent; roads 450 m away never ring
- [x] 100% statement, branch, function and line coverage of `src/lib/geo`, enforced in `vite.config.ts`

### ✅ M5: Audio and alarm screen

- [x] Four original ringtones synthesised with Web Audio (Jeepney beep, Bell, Chime, Beeps): no files, no licensing, works offline
- [x] `src/services/audio/alarmAudio.ts`:
  - unlock inside a tap (a silent one-sample sound for iOS);
  - asks Safari 17+ to keep playing with the silent switch on (`navigator.audioSession`);
  - looped playback scheduled 1.5 s ahead, which doesn't try to catch up after throttling;
  - an 8 s volume build-up for real alarms;
  - a clean fade-out on stop.
- [x] The AudioContext is created only inside the first tap, never on page load
- [x] Vibration repeats a 700/300 ms pattern while ringing; no-op on iOS; never calls the hardware unless it actually started
- [x] Sound picker with Preview (plays one cycle) and **Test alarm** (full alarm screen and sound) so riders can check volume before a trip
- [x] Full-screen alarm: "Para po!", with separate wording for _arrived_, _may have passed_ and _test_; stop name and distance; **I'm getting off** and **Snooze 1 min**; first button focused; bell animation respects reduced motion
- [x] `useAlarm` hook: ring, stop, and snooze with a countdown notice. After a snooze it asks `shouldRingAgain()` (M6 will check you're still near).
- [x] End-to-end tests in real Chromium check real Web Audio (the context runs, notes keep being scheduled, nothing after stop) and vibration calls

### ✅ M6: Trip flow and wake lock

- [x] **Start trip** (one tap): unlocks sound, requests the screen wake lock and starts GPS. If location isn't allowed yet, the explainer's "Allow" tap starts the trip, so it still counts as the user's tap.
- [x] Every GPS reading during a trip goes through `evaluateGeofence`; `arrived` or `passed` rings the alarm by itself
- [x] **I'm getting off** ends the trip with "Ingat! Safe travels."; **End trip** stops at any time; Clear is disabled mid-trip; moving the stop mid-trip restarts the geofence
- [x] Snooze rings again after 1 min while the trip is still on, and never after it ends
- [x] Wake lock (`src/services/wakeLock.ts`): re-acquired when Para Po is visible again; a warning when the browser can't keep the screen on
- [x] Watchdog: a warning after 30 s without a GPS update; a warning while readings are too inaccurate to use; a notice when starting at the stop
- [x] Follow mode keeps the rider and stop on screen, re-framing only when needed. Panning stops following; the locate button resumes it.
- [x] During a trip the radius and sound settings fold into one "Alarm settings · 300 m · Jeepney beep" row
- [x] Radius and ringtone saved to localStorage and repaired field by field if invalid
- [x] Demo ride uses a simulated clock, so 10× speed isn't rejected as a GPS glitch
- [x] End-to-end tests: the demo ride rings by itself at Ayala; an emulated phone walking into the radius rings; snooze then End trip stays quiet; the dot stays on screen
- [x] Confirmed on a real phone by the owner: the demo ride rings and the screen stays on

### ✅ M7: Installable PWA

- [x] Manifest: name and short_name "Para Po", standalone, portrait, theme `#0B3C5D`, background `#FAF7F2`; 192/512 icons, a maskable 512 and a 180 Apple touch icon
- [x] Icons rendered from the logo by `npm run icons` (Playwright's Chromium, no image library); the maskable icon keeps the artwork inside Android's safe circle
- [x] Service worker (vite-plugin-pwa / Workbox) precaches the app shell, fonts and icons (16 files, ~570 KB). Map tiles and search are not cached by the service worker, per OSM policy.
- [x] Opens with no internet after the first visit; an offline notice explains that GPS and the alarm still work and the map and search need a connection
- [x] Install: Android/desktop Chrome get a header **Install** button that uses the browser prompt (captured before React mounts); iPhone/iPad get "Share › Add to Home Screen" steps; hidden once installed
- [x] Update prompt ("A new version of Para Po is ready") checks hourly and **never appears during a trip**
- [x] `vercel.json`: `sw.js`, `workbox-*.js` and the manifest are always revalidated (route patterns are unit-tested; see Decisions)
- [x] End-to-end tests against the production build: manifest and icon sizes, **Chrome reports no installability errors**, the service worker takes control, the app opens offline with the brand font, and the offline notice comes and goes; no console errors in dev

### ✅ M8: Resilience and polish

- [x] First-trip intro, shown once: keep Para Po open and on screen, turn the volume up, and (if needed) location will be asked next. Its button is the tap that starts the trip, so sound still unlocks; it replaces the separate location explainer for that first trip.
- [x] "Welcome back" notice: after more than 3 s in the background during a trip, says for how long and that tracking may have paused
- [x] Accessibility:
  - automated **axe-core** audit (WCAG 2.1 A/AA) of the start screen, first-trip intro, running trip and alarm screen, with zero violations (verified to catch a planted contrast failure);
  - screen-reader announcements at 2 km, 1 km and 500 m, and on entering the alert zone;
  - the app behind any dialog is `inert`;
  - Leaflet zoom, fade and marker animations follow reduced motion;
  - small grey text raised from 60% to 70% ink (~4.1:1 to ~5.6:1);
  - "Para po!" marked `lang="fil"`.
- [x] **Try a demo ride** link on the start screen; **Exit demo** inside the demo
- [x] Short screens (iPhone SE size, 375×667):
  - the panel scrolls within 58% of the height, with Start/End trip pinned;
  - search hides during a trip;
  - the demo panel shrinks to two rows while riding;
  - overlay height is measured (not assumed) for map framing;
  - zoom buttons hidden on short touch screens (pinch instead).

  End-to-end tests check the map stays usable and the rider stays visible.

### 🟡 M9: Field test and portfolio

- [x] Opt-in ride recorder (Alarm settings › Testing tools): every GPS reading with the geofence's decision, plus alarm, snooze and background events; memory only, download on request
- [x] `src/lib/geo/rideLog.ts`: record, validate (`parseRideLog`) and replay (`replayRide`) rides, at 100% coverage
- [x] Fixture harness: every ride in `tests/fixtures/rides/` is replayed on each test run and must make the same decisions as on the real ride (optional `expect` block)
- [x] README for the portfolio: the story of the name, demo GIF and screenshots, how it works, limitations and trade-offs, native vs web, engineering notes, testing, privacy, credits
- [x] `npm run media`: screenshots and demo GIF generated from the production build (no ffmpeg; `gifenc` + `pngjs`)
- [x] GitHub Actions CI on every push: lint, format, types, unit tests with the coverage gate, build, Playwright
- [ ] **Waiting on you:** one real ride with the recorder on; the log is added as a fixture (trimmed for privacy)
- [ ] **Waiting on you:** which phones and browsers Para Po has been tried on, to fill in the README's "verified" column

### ✅ M10: Para Po for Android (Capacitor)

The website can't run with the screen locked. The Android app wraps the same code with Capacitor 8 and adds three native pieces.

- [x] **A1 shell:**
  - `android/` project (appId `io.github.lorredo.parapo`);
  - `vite build --mode android` (no service worker);
  - an app User-Agent for OSM/Nominatim;
  - launcher, adaptive, round and status-bar icons plus splash screens, all from the same artwork.
- [x] **A2 background location:** `createNativeProvider` (`@capacitor-community/background-geolocation`) runs a location foreground service. A demo ride also runs it (keep-alive), so screen-off behaviour is testable. The app lets the screen turn off, asks for notifications at Start trip, and its copy says "you can lock your phone".
- [x] **A3 native alarm:** `ParaPoPlugin` (Java) provides:
  - `MediaPlayer` with `USAGE_ALARM`, so it rings in silent mode, with an 8 s crescendo;
  - repeating alarm vibration;
  - a full-screen notification that wakes the screen and shows Para Po over the lock screen.

  Ringtones are rendered to WAV from the same specs as the web tones. Android 14+'s full-screen permission is detected, with a one-tap path to the switch.

- [x] **A4 reliability and release:**
  - Samsung battery tip ("Unrestricted", keep out of Sleeping apps);
  - Diagnostics panel with **Copy diagnostics** (no coordinates);
  - signed release APK (key in `~/.para-po/`, never committed; version from `package.json`);
  - CI builds the debug APK on every push;
  - GitHub Release `v1.0.0-android`.
- [x] Verified on an Android 16 emulator, with the ringer on silent:
  - tracking kept running with the screen asleep;
  - the alarm rang as `USAGE_ALARM`, woke the screen and showed over the lock screen;
  - "I'm getting off" stopped the sound, the notification and the service.
- [ ] **Waiting on you:** install the APK on the Samsung phone; run a demo ride locked in a pocket, Test alarm on silent, and one real ride with the recorder on. If anything misbehaves, paste **Copy diagnostics**.

### ✅ M11: Android-first, minimalist redesign

The Android app is the product now. The website stays only as a preview that plays the demo ride, and the whole UI gets a calmer, map-first design.

- [x] **R1 drop the PWA:**
  - the website is a demo-only preview with a "Get the app" link (`appMode` in `src/services/platform.ts`);
  - removed install prompts, update prompts, browser GPS, the screen wake lock, the background-return notice and the location explainer;
  - a self-destroying service worker cleans up old PWA installs (tested in Playwright against a production build);
  - e2e tests drive the preview's demo ride.
- [x] **R2 design system:**
  - monochrome + amber tokens that follow the phone's light/dark setting (`src/index.css`);
  - `src/components/ui/` building blocks (Button, IconButton, Chip, Card, ListGroup, Toggle, StatusPill, Sheet), each tested;
  - grey map tiles (inverted in dark mode), an amber pin and radius;
  - Android: day/night window and splash colours. The DayNight theme makes the WebView report dark mode, and Capacitor 8 already draws edge-to-edge on WebView 140+.
- [x] **R3 main screen** and **R4 settings** (shipped together, so no build had controls with nowhere to go):
  - full-screen map with no header or zoom buttons; a search pill and Settings button on top; one card per trip state at the bottom (planning, stop set, on the way, finished);
  - radius chips (300 m, 500 m, 1 km; a custom distance from Settings shows as its own chip);
  - one status line chosen by `pickStatus` (snooze, blocked location, alarm setup, GPS problems, ride log, offline, and so on), fully unit-tested;
  - amber full-screen alarm;
  - Settings: sound list (tap to hear), Test alarm, alert distance, phone setup with Fix buttons, demo ride, GPS log and diagnostics, about;
  - Android back button (`@capacitor/app`): closes Settings or the intro, else backgrounds the app; never ends a trip or silences an alarm;
  - the first-trip sheet restyled with icons;
  - verified on the emulator in light and dark mode: a locked demo ride woke the screen with the amber alarm at alarm volume.
- [x] **R5 release:**
  - kept the self-destroying service worker for now (see decisions), removed the old palette and the header logo;
  - new screenshots of the Android app (light and dark) and a demo GIF of the preview;
  - README rewritten Android-first;
  - v1.1.0 APK on GitHub Releases, signed with the same key, so it installs over 1.0.0.
- [ ] **Waiting on you:** install v1.1.0 on the Samsung phone; a demo ride locked in a pocket, Test alarm on silent, and dark mode.

### ✅ M12: Protomaps map

The street map moves off OpenStreetMap's volunteer tile server onto a self-hosted [Protomaps](https://protomaps.com) vector map, drawn with MapLibre GL JS. The data is still OpenStreetMap; the grey and black map styles now come built in instead of through a CSS filter.

- [x] **P1 map data:**
  - `scripts/tiles/extract.mjs` cuts Mega Manila (bbox `120.55,13.95,121.65,15.20`, zoom 0–14, 38 MB) out of Protomaps' daily planet build over range requests, then checks sample tiles byte-for-byte against the source;
  - the file lives on the `map-data-2026-11-30` prerelease, pinned by size and SHA-256 in `scripts/tiles/map-data.json`;
  - the website build downloads it into `dist/tiles/` (`scripts/fetch-tiles.mjs`, cached); `vercel.json` adds CORS for the app;
  - map fonts (Noto Sans, Latin) and icons for the `grayscale` and `black` styles are in `public/map/`;
  - how to refresh the map: `scripts/tiles/README.md`.
- [x] **P2 MapLibre:**
  - Leaflet replaced by MapLibre GL JS 5 (`src/components/map/MapView.tsx`) with the same props, so the app around it didn't change;
  - the style (`mapStyle.ts`, unit-tested) is Protomaps `grayscale` in light mode and `black` in dark mode, switching live, with the amber alert circle and GPS halo as GeoJSON layers on top;
  - circles in metres and framing boxes come from `src/lib/geo/circle.ts` (100% covered);
  - the stop card says when a stop is outside the street map ("The alarm still works here");
  - e2e tests read the canvas-drawn circle through `data-radius-px`, and headless Chromium uses SwiftShader for WebGL;
  - MapLibre is its own cached chunk (287 KB gzipped; the app code is 98 KB);
  - checked on the emulator in light and dark mode: the map streams from the website, a locked demo ride rang, and airplane mode shows a blank map without breaking anything.
- [x] **P3 release:**
  - README: how the map works, the Mega Manila limit, privacy (the map comes from our own site) and credits;
  - screenshots of the new map (some from earlier emulator runs, since a full retake was skipped) and a new demo GIF;
  - v1.2.0 APK on GitHub Releases, signed with the same key, so it installs over 1.1.0.
- [ ] **Waiting on you:** install v1.2.0 on the Samsung; check the map is smooth to scroll and zoom, and that it loads on mobile data.

### ✅ M13: Offline map and a new logo

The map works without data, and the logo matches the monochrome + amber design from M11.

- [x] **L1 new logo, the "arrival ring":**
  - your ride's line reaching the amber alert circle around your stop, ink on amber; chosen from four concepts;
  - replaces the navy bell pin everywhere: launcher icons (fits Android's 66 dp safe circle), splash screens, the notification icon, the favicon, the web icons and the README;
  - `scripts/icon-art.mjs` draws it, and `npm run icons` now writes `public/favicon.svg` too.
- [x] **O1 offline map:**
  - `npm run android:sync` copies the pinned Mega Manila map file into the APK's assets (not in git), stored uncompressed; the APK grows from 5 MB to about 45 MB;
  - `MapDataPlugin.java` reads pieces of it in place (offset and length in, base64 out) on its own threads, so map reads never hold up the alarm calls;
  - `AppMapSource` (`src/services/native/mapData.ts`, unit-tested) feeds those pieces to MapLibre; an APK built without the file streams from the website instead;
  - **Copy diagnostics** shows `Offline map: yes/no`;
  - checked on the emulator: a fresh install in airplane mode shows the whole region and street-level detail around Makati.
- [x] **O2 release:**
  - README: offline map, APK size, privacy, an engineering note on the range-request workaround;
  - v1.3.0 APK (45 MB) on GitHub Releases, signed with the same key; on the emulator it installed over the published 1.2.0 and showed street detail offline in an area 1.2.0 had never loaded.
- [ ] **Waiting on you:** install v1.3.0 on the Samsung; turn on airplane mode and check the map still shows streets, and that the new icon looks right on your home screen.

### ✅ M14: Renamed to Gising

"Gising" ("Wake up!") is what a seatmate says when you've dozed off near your stop; it's shorter and easier to own than "Para Po".

- [x] **R1 rename:**
  - everything a person sees: the app name, the alarm ("Gising!"), notifications, Settings and permission hints, the diagnostics header, the website title, the README;
  - kept on purpose: the package ID `io.github.lorredo.parapo` (a new one would install as a separate app and drop everyone's settings), the saved-settings and search-cache keys, the ride-log format id, and internal names (`ParaPoPlugin`, CSS and map-layer ids);
  - the repo and the website URL stay as they are for now: 1.2.0 apps stream the map from `para-po-alpha.vercel.app`;
  - new screenshots from the emulator (On the way, the alarm waking a locked phone, Settings in light and dark) and a new demo GIF;
  - version 1.4.0; 395 unit tests and 18 e2e tests pass.
- [x] **R2 release:** v1.4.0 (`gising-1.4.0.apk`) on GitHub Releases, signed with the same key; the portfolio entry now says Gising.
- [x] **R3 new addresses:**
  - the GitHub repo is now `Lorredo/gising` (old links, clones and release downloads redirect);
  - the website is now `gising.vercel.app` (Vercel project renamed to `gising`);
  - `para-po-alpha.vercel.app` stays on the project and serves the same site, because 1.2.0 apps stream the map from it; links in the app, README and portfolio point at the new addresses.

### ✅ M15: Rings with the screen off on a real phone

A rider reported that with the screen off and Gising in the background, it didn't ring at the stop. The tracking kept going, but the stop check didn't:

- **Why:** GPS comes from a native foreground service, but the stop check (the geofence) ran only in the WebView's JavaScript. With the screen off, a real phone deep-sleeps the CPU right after each reading, so the JavaScript barely ran and the alarm never started. The emulator never deep-sleeps, which is why every screen-off test passed.
- [x] **A wake lock for the trip:** `armTrip` holds a partial wake lock (`gising:trip`, 4 h safety timeout) until the trip ends, so the JavaScript geofence keeps running with the screen off.
- [x] **A native stop check:** `ParaPoPlugin` listens to the same readings the location service already broadcasts, with no second GPS request. It ignores readings less accurate than 100 m, arms after one reading outside the radius, rings after 2 readings in a row inside it, then tells the app (`tripAlarm`) to show the alarm screen. It is deliberately simpler than the JavaScript geofence and only a backstop.
- [x] **No double alarm:** ringing again with the same ringtone keeps the sound going, and the app ignores a native ring when the alarm already shows or the trip has ended.
- [x] **Only real trips:** a demo ride never arms the native check.
- [x] **Tests:**
  - `useNativeTripGuard` (arm, disarm, re-arm when the stop or radius changes, no demo, no preview);
  - two App tests;
  - JVM tests for the native rule (`StopWatchTest`), now run in CI;
  - 407 unit tests and 18 e2e tests pass.
- [x] **Emulator proof:** trip started, app sent to the background, the WebView renderer frozen with `kill -STOP`, screen off, battery unplugged; driving into the radius with `adb emu geo fix`:
  - the native check rang (`Native stop check: near the stop, ringing` in logcat), woke the screen and played at alarm volume;
  - after unfreezing, the alarm screen showed with a single sound;
  - "I'm getting off" stopped it, released the wake lock, and it didn't ring again.
- [ ] **Samsung check:** a real ride with the screen off; Battery for Gising set to "Unrestricted".
- [x] **Release:** v1.4.1 (`gising-1.4.1.apk`, SHA-256 `27027c59…af1c`) on GitHub Releases, signed with the same key; it installs over 1.4.0 and keeps settings.

## Stretch features (after the MVP)

- Saved favourite destinations (IndexedDB)
- Multiple alarms
- Off-route warning
- Battery and GPS-signal warnings
- Tagalog/English toggle (all text is already in `copy.ts`)

## Decisions log

Choices made during the build, and why.

| When | Decision                                                                                  | Why                                                                                                                                                                                                                                                                                 |
| ---- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0   | Kept **oxlint** instead of ESLint                                                         | It's the current Vite template default, and much faster.                                                                                                                                                                                                                            |
| M1   | Custom pin as an inline-SVG `divIcon`                                                     | On brand, and avoids Leaflet's default marker images, whose paths break under bundlers.                                                                                                                                                                                             |
| M1   | Tests block all OSM tile requests                                                         | Respects the tile usage policy.                                                                                                                                                                                                                                                     |
| M2   | Search on submit only                                                                     | Nominatim's policy forbids search-as-you-type.                                                                                                                                                                                                                                      |
| M2   | Rewrite "X MRT", "X LRT 2" and "X PNR" to "x station"                                     | Testing with real data showed Nominatim matches "Ayala MRT" to the MRT rail line near TriNoma, but "Ayala Station" finds the right place. A bare "MRT 3" is left alone.                                                                                                             |
| M2   | Show a kind label on each result                                                          | The same name often means several places (SM Megamall is both the mall and the bus stop).                                                                                                                                                                                           |
| M3   | **"Position unavailable" is a warning, not fatal**                                        | Found by an end-to-end test: Chromium reports it whenever the position source changes, and keeps watching. On real commutes it happens in tunnels and covered stations. Stopping there would mean missing the stop.                                                                 |
| M3   | Explain before the browser's permission prompt                                            | An unexplained prompt is the most common reason people tap "Block". Skipped when permission is already granted.                                                                                                                                                                     |
| M3   | Location starts on tap only (until M6)                                                    | No GPS use while the user is only planning a trip.                                                                                                                                                                                                                                  |
| M3   | Demo route follows EDSA via MRT-3 stations and continues past Ayala                       | It's realistic, and running past the stop lets us test passed-stop detection in M4.                                                                                                                                                                                                 |
| M3   | Straight-line distance                                                                    | A destination alarm only needs "how close am I", not the road distance.                                                                                                                                                                                                             |
| M4   | Check the path between readings, not just the readings                                    | With readings 30 s apart on a fast train, no reading may land inside the radius even though the ride went straight past the stop.                                                                                                                                                   |
| M4   | Reject impossible jumps (over 60 m/s after GPS error)                                     | Found while designing the tests: one glitch reading near the stop could later turn ordinary traffic jitter 800 m away into a false "passed" alarm.                                                                                                                                  |
| M4   | On a second "jump" in a row, trust the new reading                                        | If the reading we trusted was the glitch, every real reading after it looks like a jump. Without this, one bad first reading would block the alarm for the whole ride.                                                                                                              |
| M4   | A near miss counts as "passed"                                                            | Passing within radius + GPS accuracy and then moving away rings with "you may have passed your stop". Ringing slightly early costs little; staying silent costs the stop.                                                                                                           |
| M4   | Separate "passed" from "arrived"                                                          | The alarm screen can be honest ("You may have just passed your stop") instead of pretending you're arriving.                                                                                                                                                                        |
| M4   | Coverage gate on `src/lib/geo` only                                                       | 100% is worth enforcing for the logic that decides when to ring. UI code is covered by component and end-to-end tests instead. The gate also flagged two unreachable branches, which were removed.                                                                                  |
| M5   | Synthesise ringtones with Web Audio instead of shipping audio files                       | No licensing questions, no downloads, nothing extra to cache for offline use, and the tones are original.                                                                                                                                                                           |
| M5   | Darker "alarm red" (`#B3121F`) for the full-screen alarm                                  | White on brand Signal Red is ~3.9:1 contrast; on the darker red it's ~7:1, readable in harsh sunlight on a moving jeepney.                                                                                                                                                          |
| M5   | A test alarm starts at full volume; a real alarm builds up over 8 s                       | A test should sound exactly like the worst case; a real alarm shouldn't be a shock.                                                                                                                                                                                                 |
| M5   | Keep a **Test alarm** button in the product                                               | Volume can't be set from a web page, so riders need a way to check it before the ride. It also made M5 testable on real phones before the trip flow existed.                                                                                                                        |
| M5   | Don't create the AudioContext until a tap                                                 | Browsers warn about, and suspend, contexts created without a user gesture. Checking support no longer creates one.                                                                                                                                                                  |
| M5   | `vibration.stop()` does nothing unless vibration started                                  | Found by an end-to-end test: React StrictMode's double mount called `vibrate(0)` on page load, which browsers warn about before the first tap.                                                                                                                                      |
| M6   | Demo ride readings carry a simulated clock (ride time)                                    | Found while designing M6: at 10×, 110 m between readings one real second apart looks like 110 m/s, which M4's glitch filter would reject. Stamping readings with ride time makes it a realistic 11 m/s; seeking advances the clock too.                                             |
| M6   | Snooze rings again whenever the trip is still on (changed from "only while near")         | After snoozing, being far away means you probably passed your stop, which is exactly when it should ring again. Only ending the trip silences it for good.                                                                                                                          |
| M6   | Follow mode re-frames only when the rider would leave the visible map                     | Re-centring every second makes the map slide constantly. Panning turns it off, so riders can look around; locate turns it back on.                                                                                                                                                  |
| M6   | Fold settings away during a trip                                                          | The full panel left the map a sliver on a phone, and the map buttons collided with the demo panel.                                                                                                                                                                                  |
| M6   | Tell Leaflet when its container resizes                                                   | When the panel shrank, Leaflet left a grey, tile-less band at the bottom of the taller map.                                                                                                                                                                                         |
| M6   | A wake-lock refusal while hidden counts as "lost", not an error                           | Browsers always refuse while the page is hidden; it's re-acquired on return. Only a refusal while visible (e.g. Battery Saver) shows the warning.                                                                                                                                   |
| M6   | "Start trip" replaces the demo's own start button                                         | One flow for real and demo rides, so the demo exercises exactly what riders use.                                                                                                                                                                                                    |
| M7   | Don't cache map tiles in the service worker                                               | OSM's tile policy discourages offline or bulk tile caching. The browser's HTTP cache still helps, and the trip itself (GPS + alarm) needs no internet.                                                                                                                              |
| M7   | `registerType: 'prompt'`, and no update prompt during a trip                              | Auto-reloading to a new version mid-ride would stop GPS and the alarm.                                                                                                                                                                                                              |
| M7   | Capture `beforeinstallprompt` at module load, not in a React effect                       | Chrome can fire it before React mounts; a late listener would miss it and the Install button would never appear.                                                                                                                                                                    |
| M7   | Render icons with Playwright instead of adding an image library                           | It's already a dev dependency; one script, committed PNGs. Also caught: `URL.pathname` breaks on the space in "Para Po", so it uses `fileURLToPath`.                                                                                                                                |
| M7   | Leave 4 moderate `npm audit` advisories (glob, minimatch)                                 | They're inside Workbox's build tooling, run only at build time on the developer's machine, and never ship to users. `npm audit fix --force` would downgrade the PWA plugin. Revisit when Workbox updates.                                                                           |
| M7   | Test `vercel.json` route patterns before pushing                                          | The first M7 push failed on Vercel (`invalid-route-source-pattern`: a nested capture group in a header source) and nothing deployed. A unit test now parses every source with `path-to-regexp` v6, as Vercel does; it was checked against the broken file to confirm it catches it. |
| M8   | One first-trip intro instead of two sheets                                                | Keeping the app on screen is the most important thing a web alarm user must know; it also covers the location heads-up, so first-time riders see one sheet, not two.                                                                                                                |
| M8   | Announce only milestones (2 km, 1 km, 500 m, entering)                                    | Reading the distance every second would drown out everything else for screen-reader users.                                                                                                                                                                                          |
| M8   | `inert` behind dialogs instead of a hand-rolled focus trap                                | The platform does it properly (focus, clicks and the accessibility tree), with one attribute.                                                                                                                                                                                       |
| M8   | Hide search during a trip; compact demo panel while riding                                | Found with an iPhone SE screenshot: the demo controls covered almost the whole map, and my first short-screen test only checked the start screen.                                                                                                                                   |
| M8   | Measure the overlay height for map framing                                                | The fixed 210 px guess was taller than the whole map on small phones, so framing silently failed.                                                                                                                                                                                   |
| M8   | Check the axe audit can fail                                                              | A suite that passes first time proves nothing on its own; a planted low-contrast line confirmed axe flags `color-contrast` in this setup.                                                                                                                                           |
| M9   | Opt-in ride recorder, memory only                                                         | A GPS trace is personal data: off by default, never stored or uploaded, downloaded only on request, and the README asks for trimming before committing one.                                                                                                                         |
| M9   | Replay recorded rides in the test suite                                                   | Real commutes become permanent regression tests for the "when to ring" logic, so tuning thresholds later can't silently break a ride that worked.                                                                                                                                   |
| M9   | Recorder folded under "Testing tools"                                                     | Found by an end-to-end test: the extra checkbox pushed the panel to its height cap and shrank every rider's map to make room for a tester's option.                                                                                                                                 |
| M9   | Tap the map at positions relative to its size in tests                                    | A fixed y = 300 px tap broke when the map got shorter; relative positions follow the layout.                                                                                                                                                                                        |
| M9   | README presents native as a plan, not a product                                           | There's no native version yet (the original brief assumed one); the comparison is written as the decision behind a proposed M10.                                                                                                                                                    |
| M10  | Capacitor wrapping the same app, not a rewrite                                            | One codebase for the website and the Android app; only location, the alarm and permissions are native. The geofence, UI and ~380 tests are shared.                                                                                                                                  |
| M10  | Native alarm via our own plugin, not `@capacitor/local-notifications`                     | The standard plugin can't play at alarm volume, ring in silent mode, or wake the screen with a full-screen intent. About 200 lines of Java do exactly that.                                                                                                                         |
| M10  | Give the alarm notification its own group                                                 | Found on the emulator: Android auto-grouped it with the trip notification, flagged it `SILENT` as a group child, and then refused the full-screen intent, so the screen stayed dark.                                                                                                |
| M10  | Render the native ringtones from the web's tone specs                                     | Same sounds on both platforms, still original, with no audio files to license. Node 22 runs the TypeScript specs directly.                                                                                                                                                          |
| M10  | Demo ride runs the foreground service in the app                                          | Makes the whole screen-locked path testable on an emulator without travelling.                                                                                                                                                                                                      |
| M10  | Diagnostics panel instead of logcat                                                       | The owner tests by installing APKs, so there's no access to Android logs; **Copy diagnostics** gives the same key facts (permissions, battery, GPS, trip state) without any location.                                                                                               |
| M10  | Signing key outside the repo; CI builds debug only                                        | A leaked key would let anyone publish "updates" to installed copies. Losing it means users must reinstall, so it must be backed up.                                                                                                                                                 |
| M10  | Separate emulator (`ParaPo_Test`) for testing                                             | The existing Pixel 9a AVD stayed "unauthorized" for adb even after a cold boot (saved state inside the AVD). Creating a fresh one was non-destructive; wiping the existing one would have erased its data.                                                                          |
| M11  | Android app only; the website becomes a demo-only preview                                 | The app does what a browser can't (track and ring with the screen locked). Keeping the site as a preview lets portfolio visitors try Para Po without installing an APK.                                                                                                             |
| M11  | Ship a self-destroying service worker instead of just deleting it                         | Phones that installed the old PWA would otherwise keep serving the cached old app indefinitely. The new worker at the same `/sw.js` address unregisters itself and deletes the caches; `sw.js` is served uncached so they pick it up.                                               |
| M11  | Keep the Vibration API in the preview                                                     | It's small, tested, and makes the preview's alarm feel real on Android phones' browsers. The app vibrates natively.                                                                                                                                                                 |
| M11  | Grey map via a CSS filter on OSM's tiles                                                  | Matches the monochrome UI and makes the amber pin pop, with no new tile provider, API key or caching. Inverted for dark mode; checked on the emulator and it reads well.                                                                                                            |
| M11  | `lucide-react` icons, pinned to a release a few weeks old                                 | Consistent line icons instead of emoji; tree-shaken, ISC licence. Pinning an older exact version avoids pulling in a just-published release.                                                                                                                                        |
| M11  | Splash qualifiers `drawable-port-night-*`, not `drawable-night-port-*`                    | Found by the Gradle build: Android requires orientation before night mode in resource folder names.                                                                                                                                                                                 |
| M11  | One status line, picked by priority (`pickStatus`)                                        | The old panel could stack five notices at once. A pure function choosing the most important one keeps the screen calm and is easy to test exhaustively.                                                                                                                             |
| M11  | Alarm-setup warning and battery tip wait until after the first trip                       | Found on the emulator: a fresh install warned "may not be able to ring" before Para Po had even asked for notifications.                                                                                                                                                            |
| M11  | Re-check permissions after the notification dialog                                        | Found on the emulator: the system dialog doesn't background the app, so the "visible again" check never ran and a stale warning stayed up.                                                                                                                                          |
| M11  | Re-frame the map for layout changes only within 1.5 s of a focus request                  | Found on the emulator: when the card changed height at the end of a ride, the map flew back to where the ride started (an old request).                                                                                                                                             |
| M11  | No zoom buttons                                                                           | Pinch (phone) or scroll (desktop preview) zooms; the buttons were clutter and collided with the floating UI.                                                                                                                                                                        |
| M11  | Keep the self-destroying service worker for now, instead of removing the PWA plugin in R5 | It went live the same day; old installs only pick it up the next time they open the site. Removing it too soon could leave them on the stale cached app. Remove it in a few months.                                                                                                 |
| M11  | README screenshots from the Android app on an emulator; the GIF from the browser preview  | The app is the product, so its screenshots should be the app; the preview GIF shows exactly what a visitor can try.                                                                                                                                                                 |
| M12  | Self-host the Protomaps map file instead of using the Protomaps API                       | No API key in a public repo and APK, no non-commercial-use limit or request quota, and still $0. The trade-off: a map file per area, so the street map covers Mega Manila only.                                                                                                     |
| M12  | Mega Manila at zoom 14 (38 MB), not Metro Manila at zoom 15 (53 MB)                       | Covers the commuter belt (Bulacan, Rizal, Cavite, Laguna) where riders start and end trips. Vector tiles keep zooming in past z14; only the smallest places and building outlines thin out.                                                                                         |
| M12  | Store the map file on a GitHub prerelease, not in git                                     | A 38 MB binary in git would bloat every clone, again at every refresh. The build pins it by SHA-256. `--latest=false` keeps `releases/latest` pointing at the APK.                                                                                                                  |
| M12  | Our own extract script instead of the `pmtiles` CLI                                       | Running the downloaded Go binary wasn't allowed here. A ~300-line Node script on the `pmtiles` library does the same cut and verifies its output against the source, and anyone can rerun it with `npm run tiles:extract`.                                                          |
| M12  | Don't put the map file in the APK; the app streams it from the website                    | Capacitor's Android local server answers range requests with the rest of the file instead of the requested bytes ([capacitor#8371](https://github.com/ionic-team/capacitor/issues/8371), open). An offline map is a later option.                                                   |
| M12  | MapLibre 5, not 6                                                                         | v6 needs WebGL2; v5 still falls back to WebGL1 on old or low-end Android GPUs. Both are maintained.                                                                                                                                                                                 |
| M12  | Zoom numbers one lower than with Leaflet                                                  | MapLibre's 512 px tiles show the same scale at one zoom level lower, so 12/5/17 became 11/4/16.                                                                                                                                                                                     |
| M12  | Show the map credit even without map data                                                 | MapLibre only shows a source's credit once it loads, so offline there would be none. OpenStreetMap's licence wants it whenever the map is on screen.                                                                                                                                |
| M12  | Re-frame a just-picked stop when the map changes size                                     | Found on the emulator: the map framed the stop while the keyboard was still open, then grew when it closed, leaving the stop under the search bar.                                                                                                                                  |
| M13  | Put the map file in the APK, read through our own native plugin                           | Offline is what commuters need (tunnels, no load). The WebView can't fetch it from the APK because of capacitor#8371, but a plugin reading in place has no such problem. A 45 MB APK is fine for a sideloaded download; a map refresh now ships with an app release.                |
| M13  | Keep serving the map file from the website                                                | The web preview reads it, and 1.2.0 apps stream from it.                                                                                                                                                                                                                            |
| M14  | Rename to Gising, keep the package ID and storage keys                                    | A new package ID would make 1.4.0 a separate app with none of the user's settings. Users never see the ID.                                                                                                                                                                          |
| M14  | The alarm says "Gising!" instead of "Para po!"                                            | It's the app's name and exactly what the alarm is for.                                                                                                                                                                                                                              |
| M14  | New repo and website addresses, but keep `para-po-alpha.vercel.app` as a second domain    | GitHub redirects the old repo URL by itself; Vercel doesn't, and 1.2.0 apps fetch the map from the old address with range requests, so it keeps serving the site instead of redirecting.                                                                                            |
| M15  | Hold a partial wake lock for the whole trip                                               | The JavaScript geofence (passed-stop detection, watchdog, ride log) needs CPU with the screen off. The battery cost is small next to GPS every second.                                                                                                                              |
| M15  | Add a simple native stop check as a backstop, not a full native port of the geofence      | It rings even if the WebView can't run. Reusing the location service's broadcast avoids a second GPS request; keeping it simple avoids two complex geofences that can disagree.                                                                                                     |

## Risks and mitigations

| Risk                                  | Mitigation                                                                                                                                                  |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GPS accuracy (tall buildings, trains) | Show the accuracy halo; ignore inaccurate readings; suggest a bigger radius for rail.                                                                       |
| False alarms                          | 2 consecutive readings inside the radius; reject stale readings; snooze rings again only while the trip is still on.                                        |
| Missing the stop (fast ride, gaps)    | Passed-stop detection; lost-signal warning; 30 s watchdog.                                                                                                  |
| Permission denied                     | Explain first; step-by-step help to unblock; search and the map still work.                                                                                 |
| Screen lock and background throttling | Can't be fixed on the web. In the app (M15): a partial wake lock for the trip and a native stop check that rings even if the WebView is asleep.             |
| iOS limits                            | No vibration; wake lock needs Safari 16.4+ and was unreliable in home-screen mode before iOS 18.4; no install prompt; the silent switch can mute web audio. |
| Audio unlock                          | Unlock inside the Start tap; preview button; "turn your volume up" hint (web pages can't change system volume).                                             |
| OSM tiles or Nominatim unavailable    | CARTO tiles ready as a one-line switch; Photon as a search fallback.                                                                                        |

## Testing

- **Unit (Vitest):**
  - geometry and formatting;
  - the geocoder (rate limit, cache, back-off, cancellation);
  - location providers;
  - hooks, components and App flows, using a hand-driven fake location provider.
- **End-to-end (Playwright, Pixel 7):**
  - map, search and caching;
  - real-GPS emulation, including moving the phone mid-test;
  - the demo ride;
  - the blocked-permission path.
- **Demo ride:** `?sim=edsa&speed=10` for manual testing on any device, including a real phone, with no travel needed.
- **Real phones:**
  - Android: `adb reverse tcp:5173 tcp:5173` lets the phone use `localhost`, which counts as secure. Debug at `chrome://inspect`.
  - iPhone: use Vercel URLs with Safari Web Inspector on a Mac.
- **Field test (M9):** a real ride with recording turned on. Recorded tracks become test fixtures.

Run everything with: `npm run lint && npm run typecheck && npm run coverage && npm run build && npm run test:e2e` (`coverage` runs the unit tests and enforces 100% on `src/lib/geo`).

## Branding

- **Colours (since M11):** monochrome with one accent; the tokens are in `src/index.css`.
  - Ink `#111111` and white, or `#F4F4F5` on `#161618` in dark mode
  - Amber `#FFB703`, the accent: the alert circle, the stop pin, the logo
  - GPS Blue `#1A73E8` (the "you are here" dot only)
  - (Before M11: Deep Navy `#0B3C5D`, Signal Red, Route Teal and Warm Paper.)
- **Logo (since M13):** the "arrival ring": an ink line (your ride) reaching an ink ring with a dot (the alert circle around your stop), on an amber rounded square. Before M13 it was a navy map pin with a bell and sound waves.
- **Font:** Plus Jakarta Sans, bundled with the app so it works offline.
- **Name (since M14):** Gising, "Wake up!". Before M14 it was Para Po.
- **Voice:** friendly and polite, English with light Filipino ("Gising!", "Ingat!").

## Open questions

Defaults are in use until these are answered.

1. ~~What stack is the native version built in?~~ Answered: there isn't one yet. Native is the proposed M10.
2. Ringtones: default is synthesised tones or CC0 sounds, unless you have your own.
3. Default radius: 300 m (range 100 m to 2 km).
4. Public demo ride on the live site: yes.
5. Copy: English with light Filipino until the language toggle exists.

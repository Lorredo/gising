# Map data

Gising's street map is a [Protomaps](https://protomaps.com) vector-tile basemap: OpenStreetMap data packed into one [PMTiles](https://docs.protomaps.com/pmtiles/) file. The map reads it in small pieces with HTTP range requests, so there is no tile server.

|           |                                                                                       |
| --------- | ------------------------------------------------------------------------------------- |
| File      | `mega-manila.pmtiles` (about 38 MB)                                                   |
| Area      | bbox `120.55,13.95,121.65,15.20`: Metro Manila, Bulacan, Rizal, Cavite, Laguna        |
| Zoom      | 0–14 (the map keeps zooming in past 14 using the z14 tiles)                           |
| Stored on | a GitHub Release named `map-data-<date>` (a prerelease, so it never becomes "latest") |
| Pinned in | [`map-data.json`](map-data.json): URL, size, SHA-256                                  |

## How it gets to users

1. `npm run build` (the website build) ends with [`scripts/fetch-tiles.mjs`](../fetch-tiles.mjs). It downloads the pinned file, checks its size and SHA-256, caches it in `node_modules/.cache/para-po-tiles/`, and copies it to `dist/tiles/`.
2. Vercel serves it at `/tiles/mega-manila.pmtiles`. `vercel.json` adds CORS headers so the Android app (origin `https://localhost`) can read it.
3. `npm run android:sync` runs `fetch-tiles.mjs --android`, which copies the same file into `android/app/src/main/assets/map/` (not in git). Gradle stores it uncompressed (`noCompress 'pmtiles'`), and the app reads it in place through [`MapDataPlugin.java`](../../android/app/src/main/java/io/github/lorredo/parapo/MapDataPlugin.java), so the map works offline. The WebView can't fetch it itself: Capacitor's local server gets range requests wrong ([capacitor#8371](https://github.com/ionic-team/capacitor/issues/8371)).
4. An APK built without the file streams it from the website instead, like 1.2.0 did. **Copy diagnostics** says which (`Offline map: yes/no`). 1.2.0 apps still stream from the website at its old address, `para-po-alpha.vercel.app`, so keep `/tiles/` there and keep that domain on the Vercel project.

Fonts and map icons are small and live in `public/map/`, so they ship with both the website and the APK. They come from [protomaps/basemaps-assets](https://github.com/protomaps/basemaps-assets) at commit `028c18f`: Noto Sans (OFL, `fonts/OFL.txt`), Latin ranges only, and the `grayscale` and `black` sprites (MIT, from tangrams/icons).

Set `PARA_PO_SKIP_TILES=1` to build without the map file. The website build in CI and the end-to-end tests do this, since the tests block map requests anyway.

## Refreshing the map

Protomaps publishes a planet build every day and keeps about a week of them.

1. Find the newest build. For example, `curl -I https://build.protomaps.com/20261130.pmtiles` returns `200`.
2. Cut the area out. It only downloads our tiles (about 40 MB), then checks sample tiles byte-for-byte against the source:

   ```sh
   npm run tiles:extract -- \
     --source https://build.protomaps.com/<YYYYMMDD>.pmtiles \
     --bbox 120.55,13.95,121.65,15.20 --maxzoom 14 \
     --out mega-manila.pmtiles
   ```

3. Publish it without touching the app's "latest" release:

   ```sh
   gh release create map-data-<YYYY-MM-DD> mega-manila.pmtiles \
     --prerelease --latest=false --title "Map data <YYYY-MM-DD> (Mega Manila)"
   ```

4. Update `map-data.json` with the new `release`, `url`, `sha256` (`shasum -a 256 mega-manila.pmtiles`), `bytes` and `source`, then push. The next deploy serves the new file at the same path (the map library notices the changed ETag). The app has its copy built in, so it gets the new map with the next APK release.

To change the area, change `--bbox` and update `MAP_COVERAGE` in `src/config/map.ts` too. A unit test keeps the two in sync.

## Credits

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL). Basemap tiles and style by [Protomaps](https://github.com/protomaps/basemaps) (BSD-3 code, CC0 design).

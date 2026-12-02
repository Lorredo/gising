#!/usr/bin/env node
// Puts the map data (a PMTiles file) where a build needs it:
//   node scripts/fetch-tiles.mjs            → dist/tiles/ (the website)
//   node scripts/fetch-tiles.mjs --android  → the APK's assets (offline map)
// The file lives on a GitHub Release, not in git (it's ~40 MB and changes
// whenever the map is refreshed). See scripts/tiles/README.md.
//
// Set PARA_PO_SKIP_TILES=1 to skip it: the end-to-end tests block map
// requests anyway, and an APK without the file streams the map instead.

import { existsSync } from 'node:fs'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkMapData } from './tiles/verify.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const data = JSON.parse(
  await readFile(join(root, 'scripts/tiles/map-data.json'), 'utf8'),
)

if (process.env.PARA_PO_SKIP_TILES === '1') {
  console.log('Map data: skipped (PARA_PO_SKIP_TILES=1)')
  process.exit(0)
}

const cacheDir = join(root, 'node_modules/.cache/para-po-tiles')
const cached = join(cacheDir, `${data.sha256}.pmtiles`)
const android = process.argv.includes('--android')
const targetDir = android ? 'android/app/src/main/assets/map' : 'dist/tiles'
const target = join(root, targetDir, data.file)

if (!existsSync(cached)) {
  console.log(`Map data: downloading ${data.url}`)
  const res = await fetch(data.url)
  if (!res.ok) throw new Error(`Map data download failed: HTTP ${res.status}`)
  const bytes = new Uint8Array(await res.arrayBuffer())
  const problem = checkMapData(bytes, data)
  if (problem) throw new Error(`Map data is not the pinned file: ${problem}`)
  await mkdir(cacheDir, { recursive: true })
  await writeFile(cached, bytes)
} else {
  const problem = checkMapData(await readFile(cached), data)
  if (problem)
    throw new Error(`Cached map data is corrupt (${problem}); delete ${cached}`)
}

await mkdir(dirname(target), { recursive: true })
await copyFile(cached, target)
console.log(
  `Map data: ${data.file} (${(data.bytes / 1024 / 1024).toFixed(1)} MB) → ${targetDir}/`,
)

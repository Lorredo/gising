#!/usr/bin/env node
// Cuts a regional map file out of the Protomaps daily planet build, using
// HTTP range requests (so only our area is downloaded, not the 140 GB planet).
//
//   node scripts/tiles/extract.mjs \
//     --source https://build.protomaps.com/20261130.pmtiles \
//     --bbox 120.55,13.95,121.65,15.20 --maxzoom 14 \
//     --out mega-manila.pmtiles
//
// Then it re-reads sample tiles from the new file with the `pmtiles` library
// and checks them byte-for-byte against the source. Same job as
// `pmtiles extract` from go-pmtiles, without needing that binary.
// Format: https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md

import { writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { gunzipSync, gzipSync } from 'node:zlib'
import {
  Compression,
  PMTiles,
  bytesToHeader,
  findTile,
  readVarint,
  tileIdToZxy,
  zxyToTileId,
} from 'pmtiles'

const HEADER_BYTES = 127
const ROOT_LIMIT = 16_384 - HEADER_BYTES
const MAX_GAP = 64 * 1024 // join nearby tiles into one request
const MAX_CHUNK = 4 * 1024 * 1024
const PARALLEL = 6

const { values: args } = parseArgs({
  options: {
    source: { type: 'string' },
    bbox: { type: 'string' },
    maxzoom: { type: 'string', default: '14' },
    out: { type: 'string' },
    samples: { type: 'string', default: '300' },
  },
})
if (!args.source || !args.bbox || !args.out) {
  console.error(
    'Usage: extract.mjs --source <url> --bbox minLon,minLat,maxLon,maxLat --maxzoom 14 --out file.pmtiles',
  )
  process.exit(1)
}
const [minLon, minLat, maxLon, maxLat] = args.bbox.split(',').map(Number)
const maxZoom = Number(args.maxzoom)

// --- reading the source -----------------------------------------------------

let downloaded = 0
async function fetchRange(offset, length) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(args.source, {
        headers: { range: `bytes=${offset}-${offset + length - 1}` },
      })
      if (res.status !== 206) throw new Error(`HTTP ${res.status}`)
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length !== length)
        throw new Error(`got ${buf.length} of ${length} bytes`)
      downloaded += length
      return buf
    } catch (error) {
      if (attempt >= 4) throw error
      await new Promise((r) => setTimeout(r, 1000 * attempt))
    }
  }
}

function decompress(buf, compression) {
  if (compression === Compression.Gzip) return gunzipSync(buf)
  if (compression === Compression.None) return buf
  throw new Error(`Unsupported compression ${compression}`)
}

/** Directory bytes → entries (mirrors the library's internal reader). */
function deserialize(buf) {
  const p = { buf: new Uint8Array(buf), pos: 0 }
  const n = readVarint(p)
  const entries = []
  let id = 0
  for (let i = 0; i < n; i++) {
    id += readVarint(p)
    entries.push({ tileId: id, offset: 0, length: 0, runLength: 1 })
  }
  for (const e of entries) e.runLength = readVarint(p)
  for (const e of entries) e.length = readVarint(p)
  entries.forEach((e, i) => {
    const v = readVarint(p)
    e.offset =
      v === 0 && i > 0 ? entries[i - 1].offset + entries[i - 1].length : v - 1
  })
  return entries
}

// --- writing ------------------------------------------------------------------

function writeVarint(out, value) {
  let v = value
  while (v >= 0x80) {
    out.push((v % 0x80) | 0x80)
    v = Math.floor(v / 0x80)
  }
  out.push(v)
}

function serialize(entries) {
  const out = []
  writeVarint(out, entries.length)
  let last = 0
  for (const e of entries) {
    writeVarint(out, e.tileId - last)
    last = e.tileId
  }
  for (const e of entries) writeVarint(out, e.runLength)
  for (const e of entries) writeVarint(out, e.length)
  entries.forEach((e, i) => {
    const contiguous =
      i > 0 && e.offset === entries[i - 1].offset + entries[i - 1].length
    writeVarint(out, contiguous ? 0 : e.offset + 1)
  })
  return gzipSync(Buffer.from(out), { level: 9 })
}

/** Root directory, plus leaf directories when the root alone is too big. */
function buildDirectories(entries) {
  const root = serialize(entries)
  if (root.length <= ROOT_LIMIT) return { root, leaves: Buffer.alloc(0) }
  for (let size = 4096; ; size = Math.floor(size * 1.2)) {
    const leafBufs = []
    const rootEntries = []
    let offset = 0
    for (let i = 0; i < entries.length; i += size) {
      const leaf = serialize(entries.slice(i, i + size))
      rootEntries.push({
        tileId: entries[i].tileId,
        offset,
        length: leaf.length,
        runLength: 0,
      })
      leafBufs.push(leaf)
      offset += leaf.length
    }
    const root = serialize(rootEntries)
    if (root.length <= ROOT_LIMIT)
      return { root, leaves: Buffer.concat(leafBufs) }
  }
}

function writeHeader(h) {
  const b = Buffer.alloc(HEADER_BYTES)
  b.write('PMTiles', 0, 'ascii')
  b.writeUInt8(3, 7)
  const u64 = (pos, v) => b.writeBigUInt64LE(BigInt(v), pos)
  u64(8, h.rootOffset)
  u64(16, h.rootLength)
  u64(24, h.metadataOffset)
  u64(32, h.metadataLength)
  u64(40, h.leafOffset)
  u64(48, h.leafLength)
  u64(56, h.dataOffset)
  u64(64, h.dataLength)
  u64(72, h.addressedTiles)
  u64(80, h.tileEntries)
  u64(88, h.tileContents)
  b.writeUInt8(1, 96) // clustered
  b.writeUInt8(Compression.Gzip, 97)
  b.writeUInt8(h.tileCompression, 98)
  b.writeUInt8(h.tileType, 99)
  b.writeUInt8(0, 100)
  b.writeUInt8(h.maxZoom, 101)
  const e7 = (pos, v) => b.writeInt32LE(Math.round(v * 1e7), pos)
  e7(102, minLon)
  e7(106, minLat)
  e7(110, maxLon)
  e7(114, maxLat)
  b.writeUInt8(Math.min(10, h.maxZoom), 118)
  e7(119, (minLon + maxLon) / 2)
  e7(123, (minLat + maxLat) / 2)
  return b
}

// --- helpers ------------------------------------------------------------------

const lonToX = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z)
const latToY = (lat, z) => {
  const r = (lat * Math.PI) / 180
  return Math.floor(
    ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z,
  )
}

async function pool(items, limit, work) {
  const results = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < items.length) {
        const i = next++
        results[i] = await work(items[i], i)
      }
    }),
  )
  return results
}

const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`

// --- main -----------------------------------------------------------------------

const head = await fetchRange(0, 16_384)
const header = bytesToHeader(
  head.buffer.slice(head.byteOffset, head.byteOffset + HEADER_BYTES),
)
if (header.specVersion !== 3) throw new Error('Expected a v3 archive')
const root = deserialize(
  decompress(
    head.subarray(
      header.rootDirectoryOffset,
      header.rootDirectoryOffset + header.rootDirectoryLength,
    ),
    header.internalCompression,
  ),
)

const leafCache = new Map()
function leaf(offset, length) {
  if (!leafCache.has(offset)) {
    leafCache.set(
      offset,
      fetchRange(header.leafDirectoryOffset + offset, length).then((buf) =>
        deserialize(decompress(buf, header.internalCompression)),
      ),
    )
  }
  return leafCache.get(offset)
}

async function locate(tileId) {
  let dir = root
  for (let depth = 0; depth < 4; depth++) {
    const entry = findTile(dir, tileId)
    if (!entry) return null
    if (entry.runLength > 0)
      return { offset: entry.offset, length: entry.length }
    dir = await leaf(entry.offset, entry.length)
  }
  throw new Error('Directory too deep')
}

const wanted = []
for (let z = 0; z <= maxZoom; z++) {
  for (let x = lonToX(minLon, z); x <= lonToX(maxLon, z); x++) {
    for (let y = latToY(maxLat, z); y <= latToY(minLat, z); y++) {
      wanted.push(zxyToTileId(z, x, y))
    }
  }
}
wanted.sort((a, b) => a - b)
console.log(
  `Area ${args.bbox}, z0–${maxZoom}: ${wanted.length} tiles to look up`,
)

const located = await pool(wanted, 16, (id) => locate(id))
const tiles = wanted
  .map((tileId, i) => located[i] && { tileId, ...located[i] })
  .filter(Boolean)
console.log(
  `Found ${tiles.length} tiles (${leafCache.size} leaf directories read)`,
)

// Download unique tile contents, joining nearby ones into bigger requests.
const unique = [...new Map(tiles.map((t) => [t.offset, t])).values()].sort(
  (a, b) => a.offset - b.offset,
)
const chunks = []
for (const t of unique) {
  const last = chunks.at(-1)
  if (
    last &&
    t.offset - last.end <= MAX_GAP &&
    t.offset + t.length - last.start <= MAX_CHUNK
  ) {
    last.end = Math.max(last.end, t.offset + t.length)
    last.tiles.push(t)
  } else {
    chunks.push({ start: t.offset, end: t.offset + t.length, tiles: [t] })
  }
}
const content = new Map()
await pool(chunks, PARALLEL, async (c) => {
  const buf = await fetchRange(header.tileDataOffset + c.start, c.end - c.start)
  for (const t of c.tiles) {
    content.set(
      t.offset,
      buf.subarray(t.offset - c.start, t.offset - c.start + t.length),
    )
  }
})
console.log(
  `Downloaded ${unique.length} unique tiles in ${chunks.length} requests`,
)

// Lay out tile data in tile-id order (clustered), sharing duplicate contents.
const newOffset = new Map()
const dataBufs = []
let dataLength = 0
const entries = []
for (const t of tiles) {
  let offset = newOffset.get(t.offset)
  if (offset === undefined) {
    offset = dataLength
    newOffset.set(t.offset, offset)
    dataBufs.push(content.get(t.offset))
    dataLength += t.length
  }
  const prev = entries.at(-1)
  if (
    prev &&
    prev.offset === offset &&
    prev.tileId + prev.runLength === t.tileId
  ) {
    prev.runLength++
  } else {
    entries.push({ tileId: t.tileId, offset, length: t.length, runLength: 1 })
  }
}

const sourceMeta = JSON.parse(
  decompress(
    await fetchRange(header.jsonMetadataOffset, header.jsonMetadataLength),
    header.internalCompression,
  ).toString('utf8'),
)
const metadata = gzipSync(
  Buffer.from(
    JSON.stringify({
      ...sourceMeta,
      'para-po:extract': {
        source: args.source,
        bbox: [minLon, minLat, maxLon, maxLat],
        maxzoom: maxZoom,
      },
    }),
  ),
  { level: 9 },
)

const { root: rootDir, leaves } = buildDirectories(entries)
const metadataOffset = HEADER_BYTES + rootDir.length
const leafOffset = metadataOffset + metadata.length
const dataOffset = leafOffset + leaves.length
const file = Buffer.concat([
  writeHeader({
    rootOffset: HEADER_BYTES,
    rootLength: rootDir.length,
    metadataOffset,
    metadataLength: metadata.length,
    leafOffset,
    leafLength: leaves.length,
    dataOffset,
    dataLength,
    addressedTiles: tiles.length,
    tileEntries: entries.length,
    tileContents: unique.length,
    tileCompression: header.tileCompression,
    tileType: header.tileType,
    maxZoom,
  }),
  rootDir,
  metadata,
  leaves,
  ...dataBufs,
])
await writeFile(args.out, file)
console.log(
  `Wrote ${args.out}: ${mb(file.length)} (${entries.length} entries; downloaded ${mb(downloaded)})`,
)

// --- verify: read sample tiles back with the pmtiles library ------------------

const local = new PMTiles({
  getKey: () => args.out,
  getBytes: async (offset, length) => ({
    data: file.buffer.slice(
      file.byteOffset + offset,
      file.byteOffset + offset + length,
    ),
  }),
})
const remote = new PMTiles(args.source)
const step = Math.max(1, Math.floor(tiles.length / Number(args.samples)))
const sample = tiles.filter((_, i) => i % step === 0)
let checked = 0
await pool(sample, 8, async (t) => {
  const [z, x, y] = tileIdToZxy(t.tileId)
  const [a, b] = await Promise.all([
    local.getZxy(z, x, y),
    remote.getZxy(z, x, y),
  ])
  if (
    !a ||
    !b ||
    Buffer.compare(Buffer.from(a.data), Buffer.from(b.data)) !== 0
  ) {
    throw new Error(`Tile ${z}/${x}/${y} differs from the source`)
  }
  checked++
})
const outside = await local.getZxy(
  maxZoom,
  lonToX(maxLon, maxZoom) + 5,
  latToY(minLat, maxZoom),
)
if (outside) throw new Error('A tile outside the area was found')
const meta = await local.getMetadata()
if (!meta.vector_layers?.length)
  throw new Error('Metadata lost its vector layers')
console.log(
  `Verified ${checked} sample tiles byte-for-byte against the source ✓`,
)

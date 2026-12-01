// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { checkMapData } from '../../scripts/tiles/verify.mjs'

const mapData = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL('../../scripts/tiles/map-data.json', import.meta.url),
    ),
    'utf8',
  ),
) as { file: string; release: string; url: string; sha256: string }

describe('map data manifest', () => {
  it('points at the file on this repo’s map-data release', () => {
    expect(mapData.url).toBe(
      `https://github.com/Lorredo/para-po/releases/download/${mapData.release}/${mapData.file}`,
    )
    expect(mapData.sha256).toMatch(/^[0-9a-f]{64}$/)
  })
})

describe('checkMapData', () => {
  const bytes = new TextEncoder().encode('para po')
  const sha256 = createHash('sha256').update(bytes).digest('hex')

  it('accepts the pinned file', () => {
    expect(checkMapData(bytes, { sha256, bytes: bytes.length })).toBe(null)
  })

  it('rejects a file of the wrong size (e.g. a cut-off download)', () => {
    expect(checkMapData(bytes, { sha256, bytes: 99 })).toMatch(/99 bytes/)
  })

  it('rejects a different file of the same size', () => {
    const other = new TextEncoder().encode('para na')
    expect(checkMapData(other, { sha256, bytes: other.length })).toMatch(
      /SHA-256 mismatch/,
    )
  })
})

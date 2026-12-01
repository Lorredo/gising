import { createHash } from 'node:crypto'

/**
 * Checks downloaded map data against the pinned size and SHA-256 in
 * map-data.json, so a truncated or swapped file never gets deployed.
 * @param {Uint8Array} bytes
 * @param {{ sha256: string, bytes: number }} expected
 * @returns {string | null} what's wrong, or null when it matches
 */
export function checkMapData(bytes, expected) {
  if (bytes.length !== expected.bytes) {
    return `expected ${expected.bytes} bytes, got ${bytes.length}`
  }
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  if (sha256 !== expected.sha256) {
    return `SHA-256 mismatch: expected ${expected.sha256}, got ${sha256}`
  }
  return null
}

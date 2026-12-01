/** See verify.mjs. Returns what's wrong, or null when the file matches. */
export function checkMapData(
  bytes: Uint8Array,
  expected: { sha256: string; bytes: number },
): string | null

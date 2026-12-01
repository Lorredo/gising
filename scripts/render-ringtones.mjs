/**
 * Renders the alarm tones to WAV for the Android app, from the same specs
 * the website plays with Web Audio (src/services/audio/ringtones.ts).
 *
 *   npm run ringtones
 *
 * Node 22 runs the TypeScript sources directly (type stripping).
 * Writes android/app/src/main/res/raw/ringtone_<id>.wav (committed).
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { renderCycle, toWav } from '../src/services/audio/renderTone.ts'
import { RINGTONE_IDS, RINGTONES } from '../src/services/audio/ringtones.ts'

const out = fileURLToPath(
  new URL('../android/app/src/main/res/raw/', import.meta.url),
)
await mkdir(out, { recursive: true })
for (const id of RINGTONE_IDS) {
  const wav = toWav(renderCycle(RINGTONES[id]))
  await writeFile(`${out}ringtone_${id}.wav`, wav)
  console.log(
    `✓ res/raw/ringtone_${id}.wav (${(wav.length / 1024).toFixed(0)} KB)`,
  )
}

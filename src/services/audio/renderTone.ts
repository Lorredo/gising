import type { Ringtone, ToneStep } from './ringtones'

/**
 * Renders one cycle of a ringtone to PCM samples, matching what the Web Audio
 * engine (alarmAudio.ts) plays: same oscillators, same envelopes. Used to make
 * the Android app's alarm sounds, so both versions sound the same.
 */

export const SAMPLE_RATE = 44_100
const SILENT = 0.0001

function oscillator(wave: OscillatorType, phase: number): number {
  const s = Math.sin(phase)
  switch (wave) {
    case 'square':
      return s >= 0 ? 1 : -1
    case 'triangle':
      return (2 / Math.PI) * Math.asin(s)
    case 'sawtooth': {
      const t = phase / (2 * Math.PI)
      return 2 * (t - Math.floor(t + 0.5))
    }
    default:
      return s
  }
}

/** Gain at time t (seconds from the step's start), as alarmAudio schedules it. */
export function envelope(step: ToneStep, t: number): number {
  const peak = step.level / step.freqs.length
  const attack = 0.01
  if (t < 0 || t > step.durationS) return 0
  if (t < attack) return SILENT * (peak / SILENT) ** (t / attack)
  if (step.decay) {
    const k = (t - attack) / (step.durationS - attack)
    return peak * (SILENT / peak) ** k
  }
  const release = 0.02
  const holdUntil = step.durationS - release
  if (t < holdUntil) return peak
  return peak * (1 - (t - holdUntil) / release)
}

/** One full cycle of the ringtone, mono, values in [-1, 1]. */
export function renderCycle(
  ringtone: Ringtone,
  sampleRate = SAMPLE_RATE,
): Float32Array {
  const length = Math.round(ringtone.cycleS * sampleRate)
  const out = new Float32Array(length)
  for (const step of ringtone.steps) {
    const start = Math.round(step.at * sampleRate)
    const end = Math.min(
      length,
      Math.round((step.at + step.durationS) * sampleRate),
    )
    for (const freq of step.freqs) {
      const w = (2 * Math.PI * freq) / sampleRate
      for (let i = start; i < end; i++) {
        const t = (i - start) / sampleRate
        out[i]! += oscillator(step.wave, w * (i - start)) * envelope(step, t)
      }
    }
  }
  for (let i = 0; i < length; i++) {
    out[i] = Math.max(-1, Math.min(1, out[i]!))
  }
  return out
}

/** 16-bit mono PCM WAV file bytes. */
export function toWav(
  samples: Float32Array,
  sampleRate = SAMPLE_RATE,
): Uint8Array {
  const dataBytes = samples.length * 2
  const buffer = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(buffer)
  const text = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++)
      view.setUint8(offset + i, s.charCodeAt(i))
  }
  text(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true) // fmt chunk size
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  text(36, 'data')
  view.setUint32(40, dataBytes, true)
  samples.forEach((v, i) =>
    view.setInt16(44 + i * 2, Math.round(v * 32767), true),
  )
  return new Uint8Array(buffer)
}

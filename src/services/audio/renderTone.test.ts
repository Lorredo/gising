import { describe, expect, it } from 'vitest'
import { envelope, renderCycle, SAMPLE_RATE, toWav } from './renderTone'
import { RINGTONE_IDS, RINGTONES, type ToneStep } from './ringtones'

describe('envelope', () => {
  const held: ToneStep = {
    at: 0,
    durationS: 0.2,
    freqs: [440],
    wave: 'square',
    level: 0.2,
  }
  const decaying: ToneStep = { ...held, decay: true }

  it('ramps up fast, holds, then releases (held notes)', () => {
    expect(envelope(held, 0)).toBeLessThan(0.001)
    expect(envelope(held, 0.01)).toBeCloseTo(0.2, 5)
    expect(envelope(held, 0.1)).toBeCloseTo(0.2, 5)
    expect(envelope(held, 0.19)).toBeCloseTo(0.1, 5)
    expect(envelope(held, 0.2)).toBeCloseTo(0, 5)
    expect(envelope(held, 0.3)).toBe(0)
    expect(envelope(held, -0.1)).toBe(0)
  })

  it('rings out like a bell (decaying notes)', () => {
    expect(envelope(decaying, 0.01)).toBeCloseTo(0.2, 5)
    expect(envelope(decaying, 0.1)).toBeLessThan(0.2)
    expect(envelope(decaying, 0.2)).toBeLessThan(0.001)
  })

  it('shares the level across a chord', () => {
    expect(envelope({ ...held, freqs: [392, 494] }, 0.1)).toBeCloseTo(0.1, 5)
  })
})

describe('renderCycle', () => {
  it.each(RINGTONE_IDS)('%s: one cycle long, audible, never clipping', (id) => {
    const samples = renderCycle(RINGTONES[id])
    expect(samples.length).toBe(Math.round(RINGTONES[id].cycleS * SAMPLE_RATE))
    let peak = 0
    for (const v of samples) peak = Math.max(peak, Math.abs(v))
    expect(peak).toBeGreaterThan(0.1)
    expect(peak).toBeLessThanOrEqual(1)
  })

  it('is silent between notes', () => {
    // Beeps: notes at 0, 0.15, 0.3, 0.45 s, each 0.09 s long; quiet at 0.12 s.
    const samples = renderCycle(RINGTONES.beeps)
    expect(samples[Math.round(0.12 * SAMPLE_RATE)]).toBe(0)
  })

  it('renders every waveform shape', () => {
    for (const wave of ['sine', 'square', 'triangle', 'sawtooth'] as const) {
      const samples = renderCycle({
        id: 'beeps',
        cycleS: 0.1,
        steps: [{ at: 0, durationS: 0.05, freqs: [440], wave, level: 0.5 }],
      })
      expect(
        samples.some((v) => v !== 0),
        wave,
      ).toBe(true)
    }
  })
})

describe('toWav', () => {
  it('writes a valid 16-bit mono PCM header and the samples', () => {
    const wav = toWav(new Float32Array([0, 1, -1]), 8000)
    const view = new DataView(wav.buffer)
    const text = (o: number, n: number) =>
      String.fromCharCode(...wav.slice(o, o + n))
    expect(text(0, 4)).toBe('RIFF')
    expect(text(8, 4)).toBe('WAVE')
    expect(view.getUint16(22, true)).toBe(1) // mono
    expect(view.getUint32(24, true)).toBe(8000)
    expect(view.getUint16(34, true)).toBe(16)
    expect(view.getUint32(40, true)).toBe(6)
    expect(view.getInt16(46, true)).toBe(32767)
    expect(view.getInt16(48, true)).toBe(-32767)
    expect(wav.length).toBe(44 + 6)
  })
})

import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { copy } from '../../content/copy'
import { createFakeAudio } from '../../test/fakeAlarm'
import { SoundPicker } from './SoundPicker'

describe('SoundPicker', () => {
  it('lists the sounds with the current one checked', () => {
    const { audio } = createFakeAudio()
    render(
      <SoundPicker
        audio={audio}
        ringtoneId="bell"
        onRingtoneChange={vi.fn()}
      />,
    )
    expect(
      screen.getByRole('radiogroup', { name: copy.sound.label }),
    ).toHaveAccessibleDescription(copy.sound.volumeHint)
    expect(screen.getAllByRole('radio')).toHaveLength(4)
    expect(screen.getByRole('radio', { name: 'Bell' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  it('choosing a sound selects it and plays it once', () => {
    const { audio, finish } = createFakeAudio()
    const onRingtoneChange = vi.fn()
    render(
      <SoundPicker
        audio={audio}
        ringtoneId="jeepney"
        onRingtoneChange={onRingtoneChange}
      />,
    )
    fireEvent.click(screen.getByRole('radio', { name: 'Chime' }))
    expect(onRingtoneChange).toHaveBeenCalledWith('chime')
    expect(audio.unlock).toHaveBeenCalled()
    expect(audio.play).toHaveBeenCalledWith(
      'chime',
      expect.objectContaining({ loop: false }),
    )
    expect(screen.getByLabelText(copy.sound.playing)).toBeInTheDocument()
    act(() => finish())
    expect(screen.queryByLabelText(copy.sound.playing)).toBeNull()
  })

  it('says so if sound is not supported, and plays nothing', () => {
    const { audio } = createFakeAudio({ supported: false })
    render(
      <SoundPicker
        audio={audio}
        ringtoneId="jeepney"
        onRingtoneChange={vi.fn()}
      />,
    )
    expect(screen.getByText(copy.sound.unsupported)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Bell' }))
    expect(audio.play).not.toHaveBeenCalled()
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { copy } from '../../content/copy'
import type { NativeStatus } from '../../services/native/paraPo'
import { NativeSetupNotices } from './NativeSetupNotices'

const OK: NativeStatus = {
  notificationsGranted: true,
  batteryUnrestricted: true,
  fullScreenIntentAllowed: true,
  sdk: 35,
  release: '15',
  manufacturer: 'samsung',
  model: 'SM-A556E',
}

function setup(status: NativeStatus | null) {
  const onOpenFullScreenSettings = vi.fn()
  const onOpenAppSettings = vi.fn()
  const view = render(
    <NativeSetupNotices
      status={status}
      onOpenFullScreenSettings={onOpenFullScreenSettings}
      onOpenAppSettings={onOpenAppSettings}
    />,
  )
  return { onOpenFullScreenSettings, onOpenAppSettings, ...view }
}

describe('NativeSetupNotices', () => {
  it('shows nothing when everything is set up, or on the web', () => {
    const first = setup(OK)
    expect(screen.queryByRole('status')).toBeNull()
    first.unmount()
    setup(null)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('offers to allow full-screen alarms', () => {
    const { onOpenFullScreenSettings } = setup({
      ...OK,
      fullScreenIntentAllowed: false,
    })
    expect(screen.getByText(copy.native.fullScreenOff)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: copy.native.allow }))
    expect(onOpenFullScreenSettings).toHaveBeenCalled()
  })

  it('asks for notifications first when they are off', () => {
    const { onOpenAppSettings } = setup({
      ...OK,
      notificationsGranted: false,
      fullScreenIntentAllowed: false,
    })
    expect(screen.getByText(copy.native.notificationsOff)).toBeInTheDocument()
    expect(screen.queryByText(copy.native.fullScreenOff)).toBeNull()
    fireEvent.click(
      screen.getByRole('button', { name: copy.native.openSettings }),
    )
    expect(onOpenAppSettings).toHaveBeenCalled()
  })
})

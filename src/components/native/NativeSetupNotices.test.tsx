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

function setup(status: NativeStatus | null, batteryTipDismissed = false) {
  const onOpenFullScreenSettings = vi.fn()
  const onOpenAppSettings = vi.fn()
  const onDismissBatteryTip = vi.fn()
  const view = render(
    <NativeSetupNotices
      status={status}
      onOpenFullScreenSettings={onOpenFullScreenSettings}
      onOpenAppSettings={onOpenAppSettings}
      batteryTipDismissed={batteryTipDismissed}
      onDismissBatteryTip={onDismissBatteryTip}
    />,
  )
  return {
    onOpenFullScreenSettings,
    onOpenAppSettings,
    onDismissBatteryTip,
    ...view,
  }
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

  it('suggests Unrestricted battery (Samsung tip), and can be dismissed', () => {
    const { onOpenAppSettings, onDismissBatteryTip, unmount } = setup({
      ...OK,
      batteryUnrestricted: false,
    })
    expect(screen.getByText(copy.native.batteryTip)).toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: copy.native.openSettings }),
    )
    fireEvent.click(screen.getByRole('button', { name: copy.native.notNow }))
    expect(onOpenAppSettings).toHaveBeenCalled()
    expect(onDismissBatteryTip).toHaveBeenCalled()
    unmount()

    setup({ ...OK, batteryUnrestricted: false }, true)
    expect(screen.queryByText(copy.native.batteryTip)).toBeNull()
  })

  it('does not stack the battery tip on top of a missing permission', () => {
    setup({ ...OK, batteryUnrestricted: false, fullScreenIntentAllowed: false })
    expect(screen.queryByText(copy.native.batteryTip)).toBeNull()
  })
})

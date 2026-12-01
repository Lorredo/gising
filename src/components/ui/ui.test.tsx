import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'
import { Card } from './Card'
import { Chip } from './Chip'
import { IconButton } from './IconButton'
import { ListButton, ListGroup, ListRow } from './ListGroup'
import { Sheet } from './Sheet'
import { StatusPill } from './StatusPill'
import { Toggle } from './Toggle'

describe('Button', () => {
  it('is a plain button by default and calls onClick', () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Start trip</Button>)
    const button = screen.getByRole('button', { name: 'Start trip' })
    expect(button).toHaveAttribute('type', 'button')
    expect(button.className).toContain('bg-accent')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('has quieter variants, and can fill the width', () => {
    render(
      <>
        <Button variant="secondary">Later</Button>
        <Button variant="quiet" block>
          End trip
        </Button>
      </>,
    )
    expect(screen.getByRole('button', { name: 'Later' }).className).toContain(
      'bg-surface',
    )
    const quiet = screen.getByRole('button', { name: 'End trip' })
    expect(quiet.className).not.toContain('bg-accent')
    expect(quiet.className).toContain('w-full')
  })
})

describe('IconButton', () => {
  it('is named by its label, not its icon', () => {
    render(<IconButton label="Settings" icon={<svg />} look="floating" />)
    const button = screen.getByRole('button', { name: 'Settings' })
    expect(button.className).toContain('shadow-float')
  })
})

describe('Chip', () => {
  it('reports whether it is the selected choice', () => {
    render(
      <>
        <Chip selected>300 m</Chip>
        <Chip selected={false}>1 km</Chip>
      </>,
    )
    expect(screen.getByRole('button', { name: '300 m' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: '1 km' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })
})

describe('Card', () => {
  it('is a labelled region', () => {
    render(<Card aria-label="Trip">Ayala</Card>)
    expect(screen.getByRole('region', { name: 'Trip' })).toHaveTextContent(
      'Ayala',
    )
  })
})

describe('ListGroup', () => {
  it('groups rows under a heading', () => {
    const onClick = vi.fn()
    render(
      <ListGroup title="Alarm">
        <ListButton label="Sound" value="Bell" onClick={onClick} />
        <ListRow
          label="Version"
          description="1.1.0"
          trailing={<span>✓</span>}
        />
      </ListGroup>,
    )
    const group = screen.getByRole('region', { name: 'Alarm' })
    expect(group).toHaveTextContent('Version')
    expect(group).toHaveTextContent('1.1.0')
    fireEvent.click(screen.getByRole('button', { name: /Sound/ }))
    expect(onClick).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: /Sound/ })).toHaveTextContent(
      'Bell',
    )
  })
})

describe('Toggle', () => {
  it('is a switch with a label and description', () => {
    const onChange = vi.fn()
    render(
      <Toggle
        label="Save a GPS log"
        description="Stays on this phone."
        checked={false}
        onChange={onChange}
      />,
    )
    const toggle = screen.getByRole('switch', { name: 'Save a GPS log' })
    expect(toggle).toHaveAccessibleDescription('Stays on this phone.')
    expect(toggle).not.toBeChecked()
    fireEvent.click(toggle)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('can be disabled', () => {
    render(<Toggle label="Log" checked disabled onChange={() => {}} />)
    expect(screen.getByRole('switch', { name: 'Log' })).toBeDisabled()
  })
})

describe('StatusPill', () => {
  it('is a polite status, with an optional action', () => {
    const onClick = vi.fn()
    render(
      <StatusPill tone="warning" actions={[{ label: 'Fix', onClick }]}>
        Alarm may not ring
      </StatusPill>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Alarm may not ring')
    fireEvent.click(screen.getByRole('button', { name: 'Fix' }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('interrupts for errors', () => {
    render(<StatusPill tone="error">Location is blocked</StatusPill>)
    expect(screen.getByRole('alert')).toHaveTextContent('Location is blocked')
  })
})

describe('Sheet', () => {
  function renderSheet(onClose = vi.fn()) {
    render(
      <Sheet
        title="Before your first trip"
        onClose={onClose}
        actions={
          <>
            <Button>Got it</Button>
            <Button variant="quiet">Not now</Button>
          </>
        }
      >
        <p>You can lock your phone.</p>
      </Sheet>,
    )
    return onClose
  }

  it('is a titled modal dialog that focuses its first action', () => {
    renderSheet()
    const dialog = screen.getByRole('dialog', {
      name: 'Before your first trip',
    })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByRole('button', { name: 'Got it' })).toHaveFocus()
  })

  it('closes with Escape or a tap on the backdrop, not inside', () => {
    const onClose = renderSheet()
    fireEvent.click(screen.getByText('You can lock your phone.'))
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('dialog').parentElement!)
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})

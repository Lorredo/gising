import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { copy } from '../../content/copy'
import { RadiusChips } from './RadiusChips'

describe('RadiusChips', () => {
  it('offers three distances and marks the current one', () => {
    const onChange = vi.fn()
    render(<RadiusChips value={300} onChange={onChange} />)
    const group = screen.getByRole('group', { name: copy.radius.label })
    expect(group).toBeInTheDocument()
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      '300 m',
      '500 m',
      '1 km',
    ])
    expect(screen.getByRole('button', { name: '300 m' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    fireEvent.click(screen.getByRole('button', { name: '1 km' }))
    expect(onChange).toHaveBeenCalledWith(1000)
  })

  it('shows a custom distance from Settings in its place, selected', () => {
    render(<RadiusChips value={650} onChange={() => {}} />)
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      '300 m',
      '500 m',
      '650 m',
      '1 km',
    ])
    expect(screen.getByRole('button', { name: '650 m' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})

import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { copy } from '../../content/copy'
import { StopCard } from './TripCard'

function renderStop(lat: number, lng: number) {
  render(
    <StopCard
      destination={{ lat, lng, name: 'Somewhere' }}
      radiusM={300}
      onRadiusChange={vi.fn()}
      distanceM={null}
      accuracyM={null}
      onClear={vi.fn()}
      onStart={vi.fn()}
    />,
  )
}

describe('StopCard', () => {
  it('says nothing about the map for a stop in Mega Manila', () => {
    renderStop(14.5491, 121.028) // Ayala
    expect(screen.queryByText(copy.setup.outsideMap)).toBeNull()
  })

  it('explains the blank map for a stop outside it (the alarm still works)', () => {
    renderStop(10.3157, 123.8854) // Cebu City
    expect(screen.getByText(copy.setup.outsideMap)).toBeInTheDocument()
  })
})

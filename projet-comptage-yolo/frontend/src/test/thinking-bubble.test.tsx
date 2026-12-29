import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThinkingBubble } from '@/components/assistant/thinking-bubble'

describe('ThinkingBubble', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('enchaîne les 3 étapes et compte les secondes', () => {
    render(<ThinkingBubble />)
    expect(screen.getByText('Recherche des articles')).toBeInTheDocument()
    expect(screen.getByText('0s')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(screen.getByText('Sélection des passages')).toBeInTheDocument()
    expect(screen.getByText('3s')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(screen.getByText('Rédaction de la réponse')).toBeInTheDocument()
    expect(screen.getByText('6s')).toBeInTheDocument()
  })

  it("n'affiche la note sur le premier chargement qu'après 20 s", () => {
    render(<ThinkingBubble />)
    const note = 'La première question charge les modèles : cela peut prendre jusqu\'à une minute.'
    expect(screen.queryByText(note)).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(19_000)
    })
    expect(screen.queryByText(note)).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.getByText(note)).toBeInTheDocument()
  })
})

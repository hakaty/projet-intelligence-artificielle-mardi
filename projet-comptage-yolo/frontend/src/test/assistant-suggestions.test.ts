import { describe, expect, it } from 'vitest'
import { buildAssistantSuggestions } from '@/lib/assistant-suggestions'

describe('buildAssistantSuggestions', () => {
  it('voitures seules : seulement la suggestion toujours proposée (vitesse en agglomération)', () => {
    const suggestions = buildAssistantSuggestions({ car: 40, motorcycle: 0, bus: 0, truck: 0 })
    expect(suggestions).toHaveLength(1)
    expect(suggestions[0].question).toBe('Quelle est la vitesse maximale en agglomération ?')
  })

  it('camion présent : ajoute la suggestion poids lourd', () => {
    const suggestions = buildAssistantSuggestions({ car: 10, motorcycle: 0, bus: 0, truck: 3 })
    expect(suggestions.map((s) => s.question)).toContain('Quelle est la catégorie de permis pour les poids lourds ?')
  })

  it('bus présent : ajoute aussi la suggestion poids lourd', () => {
    const suggestions = buildAssistantSuggestions({ car: 10, motorcycle: 0, bus: 2, truck: 0 })
    expect(suggestions.map((s) => s.question)).toContain('Quelle est la catégorie de permis pour les poids lourds ?')
  })

  it('moto présente : ajoute la suggestion casque', () => {
    const suggestions = buildAssistantSuggestions({ car: 10, motorcycle: 5, bus: 0, truck: 0 })
    expect(suggestions.map((s) => s.question)).toContain('Port du casque pour les motocyclistes ?')
  })

  it('camion + bus + moto : les trois suggestions, vitesse en dernier', () => {
    const suggestions = buildAssistantSuggestions({ car: 10, motorcycle: 2, bus: 1, truck: 1 })
    expect(suggestions).toHaveLength(3)
    expect(suggestions.at(-1)?.question).toBe('Quelle est la vitesse maximale en agglomération ?')
  })
})

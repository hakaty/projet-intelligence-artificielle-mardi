import { describe, expect, it } from 'vitest'
import { parseAnswer } from '@/lib/citations'

describe('parseAnswer', () => {
  it('découpe le texte et les marqueurs [n] en jetons', () => {
    const tokens = parseAnswer('Le cadre général [1] et les arrêtés locaux [2].')
    expect(tokens).toEqual([
      { type: 'text', value: 'Le cadre général ' },
      { type: 'citation', index: 0, raw: '[1]' },
      { type: 'text', value: ' et les arrêtés locaux ' },
      { type: 'citation', index: 1, raw: '[2]' },
      { type: 'text', value: '.' },
    ])
  })

  it('renvoie un seul jeton texte sans marqueur', () => {
    expect(parseAnswer('Pas de source.')).toEqual([{ type: 'text', value: 'Pas de source.' }])
  })

  it('gère un marqueur en tout début ou toute fin de texte', () => {
    expect(parseAnswer('[1] au début')).toEqual([
      { type: 'citation', index: 0, raw: '[1]' },
      { type: 'text', value: ' au début' },
    ])
    expect(parseAnswer('à la fin [2]')).toEqual([
      { type: 'text', value: 'à la fin ' },
      { type: 'citation', index: 1, raw: '[2]' },
    ])
  })
})

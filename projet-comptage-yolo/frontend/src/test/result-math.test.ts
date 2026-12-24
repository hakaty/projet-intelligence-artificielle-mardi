import { describe, expect, it } from 'vitest'
import { percentOf, sumByClass } from '@/lib/result-math'

describe('sumByClass', () => {
  it('le total est la somme des classes', () => {
    expect(sumByClass({ car: 128, motorcycle: 31, bus: 6, truck: 11 })).toBe(176)
  })

  it('renvoie 0 sans classes', () => {
    expect(sumByClass({})).toBe(0)
  })
})

describe('percentOf', () => {
  it('calcule un pourcentage arrondi', () => {
    expect(percentOf(128, 176)).toBe(73)
    expect(percentOf(97, 176)).toBe(55)
  })

  it('renvoie 0 si le total est nul (pas de division par zéro)', () => {
    expect(percentOf(5, 0)).toBe(0)
  })
})

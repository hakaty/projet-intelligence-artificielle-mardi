import { describe, expect, it } from 'vitest'
import { parseResultExtras } from '@/api/result-extras'

describe('parseResultExtras', () => {
  it('ne renvoie aucun champ F04 pour un résultat au format actuel (CountOut seul)', () => {
    const extras = parseResultExtras({ total: 7, by_class: { car: 5 }, by_direction: { in: 4, out: 3 } })
    expect(extras.by_class_direction).toBeUndefined()
    expect(extras.passages).toBeUndefined()
    expect(extras.duration_s).toBeUndefined()
    expect(extras.annotated_video_url).toBeUndefined()
    expect(extras.speed_kmh).toBeUndefined()
    expect(extras.processing_s).toBeUndefined()
  })

  it('extrait les champs connus présents, sans exiger les autres', () => {
    const extras = parseResultExtras({
      total: 176,
      by_class: {},
      by_direction: {},
      duration_s: 94,
      speed_kmh: { car: 41 },
    })
    expect(extras.duration_s).toBe(94)
    expect(extras.speed_kmh).toEqual({ car: 41 })
    expect(extras.passages).toBeUndefined()
  })

  it("n'échoue pas sur un champ futur inconnu (passthrough)", () => {
    const extras = parseResultExtras({ total: 1, by_class: {}, by_direction: {}, champ_du_futur: 'valeur' })
    expect(extras).toBeTruthy()
  })

  it('ignore un objet malformé plutôt que de planter', () => {
    const extras = parseResultExtras({ duration_s: 'pas un nombre' })
    expect(extras).toEqual({})
  })
})

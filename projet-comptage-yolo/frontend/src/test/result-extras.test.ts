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

  it("lit tel quel un exemple réel de `ml.comptage.inference.count_video` (Hajar)", () => {
    // Reproduit le dict renvoyé par count_video (voir ml/comptage/inference.py et
    // ml/tests/test_inference.py::test_count_video_en_pixels/test_count_video_options) :
    // l'API ajoute seulement `annotated_video_url` par-dessus ce format.
    const raw = {
      total: 1,
      by_class: { car: 0, motorcycle: 0, bus: 1, truck: 0 },
      by_direction: { in: 0, out: 1 },
      by_class_direction: {
        car: { in: 0, out: 0 },
        motorcycle: { in: 0, out: 0 },
        bus: { in: 0, out: 1 },
        truck: { in: 0, out: 0 },
      },
      passages: [{ t_s: 1.18, label: 'bus', direction: 'out' }],
      duration_s: 2.4,
      processing_s: 0.87,
      speed_kmh: { bus: 30.4 },
      annotated_video_url: '/v1/jobs/abc123/video',
    }

    const extras = parseResultExtras(raw)
    expect(extras.by_class_direction).toEqual(raw.by_class_direction)
    expect(extras.passages).toEqual(raw.passages)
    expect(extras.duration_s).toBe(2.4)
    expect(extras.processing_s).toBe(0.87)
    expect(extras.speed_kmh).toEqual({ bus: 30.4 })
    expect(extras.annotated_video_url).toBe('/v1/jobs/abc123/video')
  })

  it("accepte un résultat sans speed_kmh (pas de calibration, jamais envoyé par Hajar dans ce cas)", () => {
    const extras = parseResultExtras({
      total: 1,
      by_class: { car: 0, motorcycle: 0, bus: 1, truck: 0 },
      by_direction: { in: 0, out: 1 },
      by_class_direction: { bus: { in: 0, out: 1 } },
      passages: [{ t_s: 1.18, label: 'bus', direction: 'out' }],
      duration_s: 2.4,
      processing_s: 0.87,
    })
    expect(extras.speed_kmh).toBeUndefined()
    expect(extras.duration_s).toBe(2.4)
  })
})

it('réponse réelle de l’API : `speed_kmh: null` ne fait pas perdre les autres champs', () => {
  const extras = parseResultExtras({
    total: 0,
    by_class: { car: 0 },
    by_direction: { in: 0, out: 0 },
    by_class_direction: { car: { in: 0, out: 0 } },
    passages: [],
    duration_s: 2.4,
    processing_s: 2.68,
    speed_kmh: null,
    annotated_video_url: '/v1/jobs/job-1/video',
  })
  expect(extras.annotated_video_url).toBe('/v1/jobs/job-1/video')
  expect(extras.duration_s).toBe(2.4)
  expect(extras.speed_kmh).toBeUndefined()
})

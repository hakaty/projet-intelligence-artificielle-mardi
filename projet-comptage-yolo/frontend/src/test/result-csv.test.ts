import { describe, expect, it } from 'vitest'
import { buildResultCsv } from '@/lib/result-csv'
import type { CountOutWithExtras } from '@/api/types'

describe('buildResultCsv', () => {
  it('une ligne par classe (sens global) sans extras', () => {
    const result: CountOutWithExtras = {
      total: 176,
      by_class: { car: 132, motorcycle: 28, bus: 6, truck: 10 },
      by_direction: { in: 91, out: 85 },
    }
    const csv = buildResultCsv(result)
    const lines = csv.split('\n')
    expect(lines[0]).toBe('classe,sens,nombre')
    expect(lines).toContain('Voitures,Les deux sens,132')
    expect(lines).toContain('Camions,Les deux sens,10')
    // Pas de section passages si l'extra est absent.
    expect(csv).not.toContain('t_s')
  })

  it('deux lignes par classe (in/out) quand by_class_direction est fourni', () => {
    const result: CountOutWithExtras = {
      total: 176,
      by_class: { car: 128, motorcycle: 31, bus: 6, truck: 11 },
      by_direction: { in: 97, out: 79 },
      by_class_direction: { car: { in: 70, out: 58 } },
    }
    const csv = buildResultCsv(result)
    expect(csv).toContain('Voitures,Entrées,70')
    expect(csv).toContain('Voitures,Sorties,58')
    // Les classes sans détail par sens restent en « Les deux sens ».
    expect(csv).toContain('Motos,Les deux sens,31')
  })

  it('ajoute une section passages quand ils sont présents', () => {
    const result: CountOutWithExtras = {
      total: 1,
      by_class: { car: 1 },
      by_direction: { in: 1, out: 0 },
      passages: [{ t_s: 12.4, label: 'car', direction: 'in' }],
    }
    const csv = buildResultCsv(result)
    expect(csv).toContain('t_s,classe,sens')
    expect(csv).toContain('12.4,Voitures,Entrées')
  })
})

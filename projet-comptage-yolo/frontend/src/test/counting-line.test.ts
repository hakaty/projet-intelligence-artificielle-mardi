import { describe, expect, it } from 'vitest'
import { defaultCountingLine, toPixelLine, type CountingLine } from '@/lib/counting-line'

describe('toPixelLine', () => {
  it('convertit les coordonnées 0-1 en pixels entiers de la vidéo', () => {
    const line: CountingLine = { a: { x: 0.1, y: 0.5 }, b: { x: 0.9, y: 0.5 } }
    expect(toPixelLine(line, 1280, 720)).toEqual([128, 360, 1152, 360])
  })

  it('ordonne toujours la ligne de gauche à droite (x1 ≤ x2), quelle que soit la poignée glissée', () => {
    // La poignée « a » a été glissée à droite de la poignée « b ».
    const line: CountingLine = { a: { x: 0.8, y: 0.3 }, b: { x: 0.2, y: 0.7 } }
    const [x1, y1, x2, y2] = toPixelLine(line, 1000, 500)
    expect(x1).toBeLessThanOrEqual(x2)
    expect([x1, y1, x2, y2]).toEqual([200, 350, 800, 150])
  })

  it('arrondit en entiers (le backend fait int(v))', () => {
    const line: CountingLine = { a: { x: 0.333, y: 0.667 }, b: { x: 0.666, y: 0.333 } }
    const result = toPixelLine(line, 100, 100)
    for (const value of result) {
      expect(Number.isInteger(value)).toBe(true)
    }
  })
})

describe('defaultCountingLine', () => {
  it('est horizontale, au milieu de l’image', () => {
    const line = defaultCountingLine()
    expect(line.a.y).toBeCloseTo(line.b.y)
    expect(line.a.y).toBeCloseTo(0.5)
  })
})

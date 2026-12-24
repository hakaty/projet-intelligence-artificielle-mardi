import { describe, expect, it } from 'vitest'
import { applyLinePosition, toPixelLine, type CountingLine } from '@/lib/counting-line'

const line: CountingLine = { a: { x: 0.1, y: 0.5 }, b: { x: 0.9, y: 0.5 } }

describe('toPixelLine (F04 — inverser les sens)', () => {
  it('envoie gauche → droite par défaut', () => {
    expect(toPixelLine(line, 1000, 500)).toEqual([100, 250, 900, 250])
  })

  it('« Inverser les sens » envoie les mêmes points droite → gauche', () => {
    expect(toPixelLine(line, 1000, 500, true)).toEqual([900, 250, 100, 250])
  })

  it('la ligne affichée (coordonnées) ne change pas quand on inverse : seul l’ordre change', () => {
    const normal = toPixelLine(line, 1000, 500, false)
    const reversed = toPixelLine(line, 1000, 500, true)
    expect(new Set(normal)).toEqual(new Set(reversed))
  })
})

describe('applyLinePosition', () => {
  it('Haut = 30 %, Milieu = 50 %, Bas = 70 % de la hauteur', () => {
    expect(applyLinePosition(line, 'haut').a.y).toBeCloseTo(0.3)
    expect(applyLinePosition(line, 'milieu').a.y).toBeCloseTo(0.5)
    expect(applyLinePosition(line, 'bas').a.y).toBeCloseTo(0.7)
  })

  it('garde les abscisses des poignées inchangées', () => {
    const moved = applyLinePosition(line, 'haut')
    expect(moved.a.x).toBe(line.a.x)
    expect(moved.b.x).toBe(line.b.x)
  })
})

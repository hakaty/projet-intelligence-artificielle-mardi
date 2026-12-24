import { describe, expect, it } from 'vitest'
import { scaleBoxToPercent } from '@/lib/box-scaling'
import type { DetectionBox } from '@/api/types'

const box: DetectionBox = { label: 'car', confidence: 0.94, x1: 236, y1: 70, x2: 282, y2: 106, track_id: 1 }

describe('scaleBoxToPercent', () => {
  it("met à l'échelle une boîte en pixels d'origine vers des pourcentages", () => {
    const percent = scaleBoxToPercent(box, 640, 360)
    expect(percent.left).toBeCloseTo((236 / 640) * 100)
    expect(percent.top).toBeCloseTo((70 / 360) * 100)
    expect(percent.width).toBeCloseTo(((282 - 236) / 640) * 100)
    expect(percent.height).toBeCloseTo(((106 - 70) / 360) * 100)
  })

  it('une boîte qui couvre toute une image donne 0/0/100/100', () => {
    const full: DetectionBox = { label: 'car', confidence: 1, x1: 0, y1: 0, x2: 100, y2: 50, track_id: null }
    expect(scaleBoxToPercent(full, 100, 50)).toEqual({ left: 0, top: 0, width: 100, height: 100 })
  })
})

import type { DetectionBox } from '@/api/types'

export interface BoxPercent {
  left: number
  top: number
  width: number
  height: number
}

/** Boîte en pixels de l'image d'origine → pourcentages (positionnement CSS responsive). */
export function scaleBoxToPercent(box: DetectionBox, naturalWidth: number, naturalHeight: number): BoxPercent {
  return {
    left: (box.x1 / naturalWidth) * 100,
    top: (box.y1 / naturalHeight) * 100,
    width: ((box.x2 - box.x1) / naturalWidth) * 100,
    height: ((box.y2 - box.y1) / naturalHeight) * 100,
  }
}

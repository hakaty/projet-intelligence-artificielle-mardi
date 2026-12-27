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

/**
 * Rectangle réellement occupé par une image en `object-fit: contain` à l'intérieur de son
 * conteneur, en pourcentages du conteneur. Sert à placer l'overlay des boîtes exactement sur
 * l'image (sinon les bandes vides laissées par `object-contain` sur une image en hauteur ou en
 * largeur décalent les boîtes).
 */
export function computeContainRect(
  containerWidth: number,
  containerHeight: number,
  naturalWidth: number,
  naturalHeight: number,
): BoxPercent {
  if (containerWidth <= 0 || containerHeight <= 0 || naturalWidth <= 0 || naturalHeight <= 0) {
    return { left: 0, top: 0, width: 100, height: 100 }
  }
  const scale = Math.min(containerWidth / naturalWidth, containerHeight / naturalHeight)
  const displayedWidth = naturalWidth * scale
  const displayedHeight = naturalHeight * scale
  return {
    left: ((containerWidth - displayedWidth) / 2 / containerWidth) * 100,
    top: ((containerHeight - displayedHeight) / 2 / containerHeight) * 100,
    width: (displayedWidth / containerWidth) * 100,
    height: (displayedHeight / containerHeight) * 100,
  }
}

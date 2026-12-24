import type { DetectionBox } from '@/api/types'
import { classColorVar, toVehicleClass } from '@/lib/classes'

/** Résout `var(--car)` etc. en couleur réelle (hex/rgb) pour dessiner sur un canvas. */
function resolveCssColor(varExpression: string): string {
  const probe = document.createElement('span')
  probe.style.color = varExpression
  document.body.appendChild(probe)
  const resolved = getComputedStyle(probe).color
  probe.remove()
  return resolved
}

/** Dessine l'image + les boîtes de détection sur un canvas et renvoie un PNG (Blob). */
export function renderAnnotatedImage(image: HTMLImageElement, boxes: DetectionBox[]): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('Canvas 2D indisponible'))

  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)

  const lineWidth = Math.max(2, Math.round(canvas.width / 320))
  ctx.lineWidth = lineWidth
  ctx.font = `${Math.max(12, Math.round(canvas.width / 90))}px "Overpass Mono", monospace`
  ctx.textBaseline = 'bottom'

  for (const box of boxes) {
    const vehicleClass = toVehicleClass(box.label)
    const color = vehicleClass ? resolveCssColor(`var(${classColorVar(vehicleClass)})`) : '#ffc531'
    const width = box.x2 - box.x1
    const height = box.y2 - box.y1

    ctx.strokeStyle = color
    ctx.strokeRect(box.x1, box.y1, width, height)

    const label = `${box.label} ${box.confidence.toFixed(2)}`
    const textWidth = ctx.measureText(label).width
    ctx.fillStyle = color
    ctx.fillRect(box.x1, Math.max(0, box.y1 - 16), textWidth + 8, 16)
    ctx.fillStyle = '#0b0f17'
    ctx.fillText(label, box.x1 + 4, Math.max(16, box.y1))
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error("Impossible de générer l'image annotée"))
    }, 'image/png')
  })
}

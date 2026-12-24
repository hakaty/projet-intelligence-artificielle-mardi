/** Position normalisée (0 à 1) d'une poignée, relative à la vidéo affichée à l'écran. */
export interface LineHandle {
  x: number
  y: number
}

export interface CountingLine {
  a: LineHandle
  b: LineHandle
}

/** Ligne par défaut : horizontale, au milieu de l'image, comme sur la maquette. */
export function defaultCountingLine(): CountingLine {
  return { a: { x: 0.12, y: 0.5 }, b: { x: 0.88, y: 0.5 } }
}

export function clampHandle(handle: LineHandle): LineHandle {
  return { x: Math.min(1, Math.max(0, handle.x)), y: Math.min(1, Math.max(0, handle.y)) }
}

/**
 * Convertit la ligne (coordonnées 0-1 à l'écran) en pixels entiers de la vidéo d'origine,
 * toujours ordonnée de gauche à droite (x1 ≤ x2) : le backend fait `int(v)` et le sens
 * « in »/« out » de `ml/comptage/inference.py` suppose cet ordre.
 */
export function toPixelLine(
  line: CountingLine,
  videoWidth: number,
  videoHeight: number,
): [number, number, number, number] {
  const [left, right] = [line.a, line.b].sort((p, q) => p.x - q.x)
  return [
    Math.round(left.x * videoWidth),
    Math.round(left.y * videoHeight),
    Math.round(right.x * videoWidth),
    Math.round(right.y * videoHeight),
  ]
}

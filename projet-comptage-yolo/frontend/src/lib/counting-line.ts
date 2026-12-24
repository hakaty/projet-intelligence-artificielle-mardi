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

export type LinePosition = 'haut' | 'milieu' | 'bas'

/** Haut = 30 %, Milieu = 50 %, Bas = 70 % de la hauteur (CLAUDE.md F04) : ligne horizontale. */
export const LINE_POSITION_Y: Record<LinePosition, number> = {
  haut: 0.3,
  milieu: 0.5,
  bas: 0.7,
}

/** Déplace la ligne (en gardant ses abscisses) à la hauteur d'une position prédéfinie. */
export function applyLinePosition(line: CountingLine, position: LinePosition): CountingLine {
  const y = LINE_POSITION_Y[position]
  return { a: { ...line.a, y }, b: { ...line.b, y } }
}

/**
 * Convertit la ligne (coordonnées 0-1 à l'écran) en pixels entiers de la vidéo d'origine.
 * Par défaut toujours ordonnée de gauche à droite (x1 ≤ x2) : le backend fait `int(v)` et
 * le sens « in »/« out » de `ml/comptage/inference.py` suppose cet ordre.
 *
 * `reversed` (bouton « Inverser les sens », F04) envoie les deux mêmes points dans l'ordre
 * inverse (droite → gauche) : la ligne affichée à l'écran ne bouge pas, mais
 * `CompteurLigne` (ml/comptage/compteur.py) échange sens_1/sens_2, donc in/out.
 */
export function toPixelLine(
  line: CountingLine,
  videoWidth: number,
  videoHeight: number,
  reversed = false,
): [number, number, number, number] {
  const [left, right] = [line.a, line.b].sort((p, q) => p.x - q.x)
  const [start, end] = reversed ? [right, left] : [left, right]
  return [
    Math.round(start.x * videoWidth),
    Math.round(start.y * videoHeight),
    Math.round(end.x * videoWidth),
    Math.round(end.y * videoHeight),
  ]
}

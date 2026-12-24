import type { CountingLine } from './counting-line'

/**
 * Fichier vidéo choisi en étape 1, gardé en mémoire (jamais localStorage) le temps de
 * placer la ligne en étape 2. Un module singleton suffit : une seule analyse à la fois,
 * et la navigation entre `/analyse` et `/analyse/reglages` démonte les deux pages.
 */
export interface AnalyseVideoSession {
  file: File
  objectUrl: string
}

let current: AnalyseVideoSession | null = null

export function setAnalyseVideo(file: File | null): AnalyseVideoSession | null {
  if (current) URL.revokeObjectURL(current.objectUrl)
  current = file ? { file, objectUrl: URL.createObjectURL(file) } : null
  return current
}

export function getAnalyseVideo(): AnalyseVideoSession | null {
  return current
}

/** Derniers réglages lancés, pour que « Réessayer » (écran d'échec) rejoue le même job. */
export interface LastCountSettings {
  file: File
  line: CountingLine
  confidence: number
  videoWidth: number
  videoHeight: number
  reversed: boolean
}

let lastSettings: LastCountSettings | null = null

export function setLastCountSettings(settings: LastCountSettings): void {
  lastSettings = settings
}

export function getLastCountSettings(): LastCountSettings | null {
  return lastSettings
}

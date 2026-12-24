/** Limites de la maquette (le backend n'en impose pas) : MP4 ≤ 2 min, JPG/PNG, 50 Mo max. */
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024
export const MAX_VIDEO_DURATION_SECONDS = 120

export type MediaKind = 'video' | 'image'

export interface MediaValidationError {
  code: 'type' | 'size' | 'duration'
  message: string
}

const VIDEO_TYPES = ['video/mp4']
const IMAGE_TYPES = ['image/jpeg', 'image/png']

export function detectMediaKind(file: File): MediaKind | null {
  if (VIDEO_TYPES.includes(file.type)) return 'video'
  if (IMAGE_TYPES.includes(file.type)) return 'image'
  return null
}

/** Vérifie le type et la taille ; la durée (vidéo seulement) se vérifie à part, une fois lue. */
export function validateFileTypeAndSize(file: File): MediaValidationError | null {
  const kind = detectMediaKind(file)
  if (!kind) {
    return { code: 'type', message: 'Formats acceptés : vidéo MP4, image JPG ou PNG.' }
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { code: 'size', message: 'Fichier trop volumineux : 50 Mo maximum.' }
  }
  return null
}

export function validateVideoDuration(durationSeconds: number): MediaValidationError | null {
  if (durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
    return { code: 'duration', message: 'Vidéo trop longue : 2 minutes maximum.' }
  }
  return null
}

/** Lit la durée d'une vidéo côté navigateur via un élément <video> hors DOM. */
export function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => {
      const duration = video.duration
      URL.revokeObjectURL(url)
      resolve(duration)
    }
    video.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Vidéo illisible : codec non supporté ou fichier corrompu.'))
    }
    video.src = url
  })
}

export function formatFileSize(bytes: number): string {
  const mo = bytes / (1024 * 1024)
  return `${mo.toFixed(mo >= 10 ? 0 : 1)} Mo`
}

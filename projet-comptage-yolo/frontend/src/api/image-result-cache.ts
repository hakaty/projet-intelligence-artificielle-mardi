import type { QueryClient } from '@tanstack/react-query'
import { useQueryClient } from '@tanstack/react-query'
import type { DetectionOut } from './types'

/**
 * `POST /v1/detect/image` et `POST /v1/cameras/{id}/capture` renvoient `DetectionOut`
 * (boîtes + comptes) mais jamais l'image elle-même. Le front garde l'image à part (objet
 * en mémoire, jamais l'API) pour l'écran `/resultats/image/:id` : `imageUrl` vaut `null`
 * pour une capture caméra (pas de fichier source disponible côté navigateur).
 */
export interface ImageResultEntry {
  result: DetectionOut
  imageUrl: string | null
  confidence: number
  fileName: string | null
}

function queryKey(id: string) {
  return ['detection-image', id] as const
}

export function setImageResult(queryClient: QueryClient, id: string, entry: ImageResultEntry): void {
  queryClient.setQueryData(queryKey(id), entry)
}

export function useImageResult(id: string | undefined): ImageResultEntry | undefined {
  const queryClient = useQueryClient()
  if (!id) return undefined
  return queryClient.getQueryData<ImageResultEntry>(queryKey(id))
}

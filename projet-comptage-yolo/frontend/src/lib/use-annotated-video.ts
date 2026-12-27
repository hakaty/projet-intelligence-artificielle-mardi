import { useEffect, useState } from 'react'
import { api } from '@/api/client'
import { mocksForced } from '@/api/mock'

export type AnnotatedVideoState =
  | { status: 'idle' }
  | { status: 'loading' }
  /** `blobUrl` : à passer tel quel en `<video src>` ; `blob` absent en mode mock (fichier statique). */
  | { status: 'ready'; blobUrl: string; blob?: Blob }
  | { status: 'unavailable' }

/**
 * Télécharge la vidéo annotée (`GET /v1/jobs/{id}/video`) avec le jeton d'authentification
 * (l'API l'exige), via Axios en `blob`, puis l'expose comme URL d'objet pour `<video src>` et
 * pour le téléchargement. Absence d'URL, 404 (purgée) ou 503 (module absent) → « indisponible »,
 * jamais une erreur affichée.
 */
export function useAnnotatedVideo(url: string | undefined): AnnotatedVideoState {
  const [state, setState] = useState<AnnotatedVideoState>({ status: 'idle' })

  useEffect(() => {
    if (!url) {
      setState({ status: 'unavailable' })
      return
    }

    // Mocks : fichier statique servi directement, sans jeton, pas de blob à révoquer.
    if (mocksForced()) {
      setState({ status: 'ready', blobUrl: url })
      return
    }

    let cancelled = false
    let objectUrl: string | undefined
    setState({ status: 'loading' })

    api
      .get<Blob>(url, { responseType: 'blob' })
      .then((response) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(response.data)
        setState({ status: 'ready', blobUrl: objectUrl, blob: response.data })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'unavailable' })
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url])

  return state
}

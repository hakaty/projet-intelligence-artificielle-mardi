import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { withMockFallback } from './mock/with-fallback'
import type { CameraOut } from './types'

/** Reprend `docs/maquette/sources/Cameras.dc.html` : caméras 511NY de démonstration. */
const MOCK_CAMERAS: CameraOut[] = [
  { id: 'cam-511ny-495-48th', name: 'I-495 @ 48th St', location: 'Queens, NY' },
  { id: 'cam-511ny-25a-main', name: 'NY-25A @ Main St', location: 'Nassau, NY' },
]

/** GET /v1/cameras : contrat Membre 4 (503 tant que le module n'est pas livré). */
export async function fetchCameras(): Promise<CameraOut[]> {
  return withMockFallback(
    async () => (await api.get<CameraOut[]>('/v1/cameras')).data,
    () => MOCK_CAMERAS,
  )
}

export function useCameras() {
  return useQuery({ queryKey: ['cameras'], queryFn: fetchCameras })
}

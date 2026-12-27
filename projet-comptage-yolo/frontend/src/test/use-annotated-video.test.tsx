import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { useAnnotatedVideo } from '@/lib/use-annotated-video'

describe('useAnnotatedVideo', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('aucune URL → indisponible immédiatement, sans appel réseau', async () => {
    const get = vi.spyOn(api, 'get')
    const { result } = renderHook(() => useAnnotatedVideo(undefined))
    expect(result.current.status).toBe('unavailable')
    expect(get).not.toHaveBeenCalled()
  })

  it('mode mock : utilise directement l’URL statique, sans appel API (pas de jeton nécessaire)', async () => {
    vi.stubEnv('VITE_USE_MOCKS', 'true')
    const get = vi.spyOn(api, 'get')
    const { result } = renderHook(() => useAnnotatedVideo('/mock/annotated-sample.mp4'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current).toMatchObject({ status: 'ready', blobUrl: '/mock/annotated-sample.mp4' })
    expect(get).not.toHaveBeenCalled()
  })

  it('mode réel : télécharge en blob via Axios (jeton ajouté par l’intercepteur) et expose une URL d’objet', async () => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
    const blob = new Blob(['video'], { type: 'video/mp4' })
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: blob })

    const { result } = renderHook(() => useAnnotatedVideo('/v1/jobs/job-1/video'))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    expect(get).toHaveBeenCalledWith('/v1/jobs/job-1/video', { responseType: 'blob' })
    expect(result.current).toMatchObject({ status: 'ready' })
    if (result.current.status === 'ready') {
      expect(result.current.blobUrl.startsWith('blob:')).toBe(true)
      expect(result.current.blob).toBe(blob)
    }
  })

  it('404 (vidéo purgée) ou 503 (module absent) → indisponible, jamais une erreur affichée', async () => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
    vi.spyOn(api, 'get').mockRejectedValue({ isAxiosError: true, response: { status: 404 } })

    const { result } = renderHook(() => useAnnotatedVideo('/v1/jobs/job-1/video'))
    await waitFor(() => expect(result.current.status).toBe('unavailable'))
  })
})

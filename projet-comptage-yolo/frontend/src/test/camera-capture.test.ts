import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { captureCamera } from '@/api/cameras'

describe('captureCamera', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('envoie camera_id et duration_seconds en JSON à /v1/cameras/{id}/capture', async () => {
    const detection = { boxes: [], counts: { car: 0, motorcycle: 0, bus: 0, truck: 0 } }
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: detection })

    const result = await captureCamera('cam-511ny-25a-main', 45)

    expect(post).toHaveBeenCalledWith('/v1/cameras/cam-511ny-25a-main/capture', {
      camera_id: 'cam-511ny-25a-main',
      duration_seconds: 45,
    })
    expect(result).toEqual(detection)
  })

  // F09a : hors VITE_USE_MOCKS=true, plus de secours caché sur 503 — l'erreur réelle
  // remonte à l'appelant (voir api/mock/with-fallback.ts).
  it('propage l’erreur si le module caméras répond 503 (pas de secours caché hors mock)', async () => {
    vi.spyOn(api, 'post').mockRejectedValue({ isAxiosError: true, response: { status: 503 } })

    await expect(captureCamera('cam-511ny-25a-main', 30)).rejects.toBeTruthy()
  })
})

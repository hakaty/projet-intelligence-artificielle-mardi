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

  it('retombe sur la donnée simulée si le module caméras répond 503', async () => {
    vi.spyOn(api, 'post').mockRejectedValue({ isAxiosError: true, response: { status: 503 } })

    const result = await captureCamera('cam-511ny-25a-main', 30)

    expect(result.boxes.length).toBeGreaterThan(0)
  })
})

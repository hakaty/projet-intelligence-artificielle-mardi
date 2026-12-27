import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from '@/api/client'
import { TranscribeUnavailableError, transcribeAudio } from '@/api/rag'

describe('transcribeAudio', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('envoie le fichier en multipart à /v1/rag/transcribe sans forcer le Content-Type (boundary auto)', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: { text: 'bonjour', language: 'fr' } })

    const result = await transcribeAudio(new Blob(['audio'], { type: 'audio/webm' }))

    expect(post).toHaveBeenCalledWith('/v1/rag/transcribe', expect.any(FormData))
    expect(post.mock.calls[0]).toHaveLength(2) // pas de 3e argument { headers } qui casserait le boundary
    expect(result).toEqual({ text: 'bonjour', language: 'fr' })
  })

  it('422 (fichier audio invalide) → « Audio illisible, réessayez »', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new ApiError('fichier invalide', 422))
    await expect(transcribeAudio(new Blob())).rejects.toMatchObject({
      message: 'Audio illisible, réessayez',
    })
  })

  it('413 (> 5 Mo) → « Enregistrement trop long »', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new ApiError('fichier trop gros', 413))
    await expect(transcribeAudio(new Blob())).rejects.toMatchObject({
      message: 'Enregistrement trop long',
    })
  })

  it('503 (module absent) → « Dictée indisponible »', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new ApiError('Service indisponible : module absent', 503))
    await expect(transcribeAudio(new Blob())).rejects.toBeInstanceOf(TranscribeUnavailableError)
    await expect(transcribeAudio(new Blob())).rejects.toMatchObject({ message: 'Dictée indisponible' })
  })
})

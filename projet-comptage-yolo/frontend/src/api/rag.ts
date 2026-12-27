import { useMutation } from '@tanstack/react-query'
import { api, ApiError, isServiceUnavailable } from './client'
import { findMockRagAnswer, MOCK_TRANSCRIPTION, mocksForced } from './mock'
import { markMockUsed } from '@/lib/mock-status'
import { parseRagExtras } from './rag-extras'
import type { RagAskOutWithExtras, RagTranscribeOut } from './types'

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * POST /v1/rag/ask : contrat Membre 4 (503 tant que le module n'est pas branché).
 * `context`, s'il est fourni (carte « Lié à l'analyse »), est ajouté au début de la
 * question envoyée (`RagAskIn` n'a pas encore de champ dédié, voir `integration-front.md`).
 */
export async function askRag(question: string, topK = 5, context?: string): Promise<RagAskOutWithExtras> {
  const sentQuestion = context ? `Contexte : ${context}\nQuestion : ${question}` : question

  if (mocksForced()) {
    markMockUsed()
    await delay(1000)
    return findMockRagAnswer(question)
  }

  // Plus de secours caché sur 503/réseau (voir api/mock/with-fallback.ts) : hors
  // VITE_USE_MOCKS=true, une vraie panne remonte telle quelle jusqu'à l'écran.
  const { data } = await api.post<RagAskOutWithExtras>('/v1/rag/ask', { question: sentQuestion, top_k: topK })
  return { ...data, ...parseRagExtras(data) }
}

export function useAskRag() {
  return useMutation({
    mutationFn: ({ question, topK, context }: { question: string; topK?: number; context?: string }) =>
      askRag(question, topK, context),
  })
}

export class TranscribeUnavailableError extends Error {
  constructor(message = 'Dictée indisponible') {
    super(message)
    this.name = 'TranscribeUnavailableError'
  }
}

/**
 * POST /v1/rag/transcribe (réel) : multipart `{file}` → `{text, language}`.
 * 422 (fichier invalide) → « Audio illisible, réessayez » ; 413 (> 5 Mo) →
 * « Enregistrement trop long » ; 503 (module absent) ou 404 → « Dictée indisponible ».
 */
export async function transcribeAudio(blob: Blob): Promise<RagTranscribeOut> {
  if (mocksForced()) {
    markMockUsed()
    await delay(1200)
    return { text: MOCK_TRANSCRIPTION }
  }

  try {
    const form = new FormData()
    form.append('file', blob, 'question.webm')
    const { data } = await api.post<RagTranscribeOut>('/v1/rag/transcribe', form)
    return data
  } catch (error) {
    const status = error instanceof ApiError ? error.status : undefined
    if (status === 422) throw new TranscribeUnavailableError('Audio illisible, réessayez')
    if (status === 413) throw new TranscribeUnavailableError('Enregistrement trop long')
    if (status === 404 || isServiceUnavailable(error)) throw new TranscribeUnavailableError('Dictée indisponible')
    throw error
  }
}

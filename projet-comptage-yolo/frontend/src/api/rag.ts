import { useMutation } from '@tanstack/react-query'
import { api } from './client'
import { withMockFallback } from './mock/with-fallback'
import type { RagAskOut } from './types'

/** POST /v1/rag/ask : contrat Membre 4 (503 tant que le module n'est pas livré). */
export async function askRag(question: string, topK = 5): Promise<RagAskOut> {
  return withMockFallback(
    async () => (await api.post<RagAskOut>('/v1/rag/ask', { question, top_k: topK })).data,
    () => ({
      answer: "Réponse simulée : le module RAG (Membre 4) n'est pas encore branché.",
      sources: [],
    }),
  )
}

export function useAskRag() {
  return useMutation({
    mutationFn: ({ question, topK }: { question: string; topK?: number }) => askRag(question, topK),
  })
}

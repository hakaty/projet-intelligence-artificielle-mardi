import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { MOCK_HEALTH } from './mock'
import { withMockFallback } from './mock/with-fallback'
import type { HealthOut } from './types'

/** GET /health : utilisé pour la version du modèle en bas de la barre latérale. */
export async function fetchHealth(): Promise<HealthOut> {
  return withMockFallback(
    async () => (await api.get<HealthOut>('/health')).data,
    () => MOCK_HEALTH,
  )
}

export function useHealth() {
  return useQuery({ queryKey: ['health'], queryFn: fetchHealth, staleTime: 60_000 })
}

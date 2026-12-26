import { markMockUsed } from '@/lib/mock-status'
import { mocksForced } from './index'

/**
 * Donnée simulée seulement si `VITE_USE_MOCKS=true` (dev, tests, CI) — sinon l'API réelle
 * est appelée et toute erreur (503 « module non livré », réseau injoignable, 401, 403…)
 * remonte telle quelle jusqu'à l'écran. Avant F09a, une erreur 503/réseau retombait aussi
 * silencieusement sur le mock même sans `VITE_USE_MOCKS=true` : en production, ça masquait
 * une vraie panne derrière des chiffres inventés. Voir docs/integration-front.md.
 */
export async function withMockFallback<T>(
  real: () => Promise<T>,
  mock: () => T | Promise<T>,
): Promise<T> {
  if (mocksForced()) {
    markMockUsed()
    return mock()
  }
  return real()
}

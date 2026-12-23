import { isServiceUnavailable } from '@/api/client'
import { markMockUsed } from '@/lib/mock-status'
import { mocksForced } from './index'

/**
 * Appelle l'API réelle ; retombe sur la donnée simulée si `VITE_USE_MOCKS=true`,
 * ou si la route répond 503 (module non livré) ou le réseau est injoignable.
 * Toute autre erreur (401, 403, 422…) est propagée telle quelle.
 */
export async function withMockFallback<T>(
  real: () => Promise<T>,
  mock: () => T | Promise<T>,
): Promise<T> {
  if (mocksForced()) {
    markMockUsed()
    return mock()
  }
  try {
    return await real()
  } catch (error) {
    if (isServiceUnavailable(error)) {
      markMockUsed()
      return mock()
    }
    throw error
  }
}

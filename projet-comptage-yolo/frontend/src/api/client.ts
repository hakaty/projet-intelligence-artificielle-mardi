import axios, { AxiosError } from 'axios'
import { getToken, setToken } from '@/auth/token-store'
import { navigateTo } from '@/lib/navigation'

export class ApiError extends Error {
  status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/** 503 (module non livré) ou réseau injoignable. En mode mock (`VITE_USE_MOCKS=true`), les
 * appelants peuvent choisir de retomber sur une donnée simulée ; sinon (notamment en
 * production), l'erreur formatée ci-dessous remonte telle quelle jusqu'à l'écran. */
export function isServiceUnavailable(error: unknown): boolean {
  // Un ApiError sans statut vient d'une erreur réseau (pas de réponse du tout).
  if (error instanceof ApiError) return error.status === 503 || error.status === undefined
  if (axios.isAxiosError(error)) return error.response?.status === 503 || !error.response
  return false
}

/** Message lisible pour un `ApiError` (409 « propre compte », « dernier admin », etc.), sinon `null`. */
export function apiErrorMessage(error: unknown): string | null {
  if (error instanceof ApiError) return error.message
  return null
}

export const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ detail?: string }>) => {
    const status = error.response?.status
    const requestUrl = error.config?.url ?? ''
    const isLoginRequest = requestUrl.includes('/auth/token')

    if (status === 401 && !isLoginRequest) {
      setToken(null)
      navigateTo('/connexion')
    } else if (status === 403) {
      navigateTo('/interdit')
    }

    if (status === 429) {
      return Promise.reject(new ApiError('Trop de requêtes, réessayez dans un instant', 429))
    }

    const detail = error.response?.data?.detail
    if (status === 503 || !error.response) {
      // Erreur affichée telle quelle (pas de donnée simulée cachée derrière), voir
      // api/mock/with-fallback.ts : « Service indisponible : … » plutôt qu'un message
      // technique brut (ex. "Network Error").
      const detailText = typeof detail === 'string' ? detail : error.message || 'connexion impossible'
      return Promise.reject(new ApiError(`Service indisponible : ${detailText}`, status))
    }

    const message = typeof detail === 'string' ? detail : error.message
    return Promise.reject(new ApiError(message, status))
  },
)

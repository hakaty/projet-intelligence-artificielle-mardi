/**
 * Jeton d'accès conservé uniquement en mémoire (jamais localStorage/sessionStorage/cookie).
 * Module partagé entre le client axios (en-tête Authorization) et AuthProvider (état React),
 * pour que l'intercepteur axios lise toujours le jeton courant sans dépendre du rendu React.
 */
type TokenListener = (token: string | null) => void

let currentToken: string | null = null
const listeners = new Set<TokenListener>()

export function getToken(): string | null {
  return currentToken
}

export function setToken(next: string | null): void {
  currentToken = next
  listeners.forEach((listener) => listener(next))
}

export function subscribeToken(listener: TokenListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

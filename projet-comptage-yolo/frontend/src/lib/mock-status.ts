import { useSyncExternalStore } from 'react'

/**
 * Bascule globale et réactive : passe à vrai dès qu'un écran retombe sur une donnée
 * simulée (mock forcé par VITE_USE_MOCKS, ou secours sur 503 / réseau injoignable).
 * Lue par le bandeau « Données simulées ».
 */
let active = false
const listeners = new Set<() => void>()

export function markMockUsed(): void {
  if (!active) {
    active = true
    listeners.forEach((listener) => listener())
  }
}

export function resetMockStatus(): void {
  if (active) {
    active = false
    listeners.forEach((listener) => listener())
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): boolean {
  return active
}

export function useMockActive(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot)
}

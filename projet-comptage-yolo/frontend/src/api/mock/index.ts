export * from './data'

/** `VITE_USE_MOCKS=true` force les données simulées même si l'API répond. */
export function mocksForced(): boolean {
  return import.meta.env.VITE_USE_MOCKS === 'true'
}

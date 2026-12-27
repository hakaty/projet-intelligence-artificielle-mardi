import type { UserOut } from '@/api/types'

/**
 * Comptes de démo (mots de passe inclus) : isolés dans ce module, importé dynamiquement
 * uniquement quand `VITE_USE_MOCKS=true` (voir `AuthProvider.login`). En production
 * (`VITE_USE_MOCKS` résolu à autre chose que "true" à la compilation), cette branche est
 * du code mort éliminé par Rollup/terser : ce fichier n'est jamais empaqueté dans `dist/`.
 */
export interface MockAccount {
  user: UserOut
  password: string
  token: string
}

export const MOCK_ACCOUNTS: MockAccount[] = [
  { user: { id: 101, email: 'admin@demo.local', role: 'admin', active: true }, password: 'demo-admin-2026', token: 'mock-token-admin' },
  { user: { id: 102, email: 'user@demo.local', role: 'user', active: true }, password: 'demo-user-2026', token: 'mock-token-user' },
]

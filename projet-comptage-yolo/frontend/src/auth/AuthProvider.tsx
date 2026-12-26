import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { fetchMe, login as loginRequest } from '@/api/auth'
import { ApiError } from '@/api/client'
import type { UserOut } from '@/api/types'
import { mocksForced } from '@/api/mock'
import { markMockUsed } from '@/lib/mock-status'
import { setToken } from './token-store'

interface AuthContextValue {
  user: UserOut | null
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserOut | null>(null)

  const login = useCallback(async (email: string, password: string) => {
    if (mocksForced()) {
      // Import dynamique : les comptes de démo (et leurs mots de passe) ne doivent jamais
      // atterrir dans le bundle de production. Avec VITE_USE_MOCKS résolu à autre chose que
      // "true" à la compilation, cette branche entière est éliminée par Rollup/terser — ni
      // appelée, ni empaquetée (voir src/api/mock/accounts.ts).
      const { MOCK_ACCOUNTS } = await import('@/api/mock/accounts')
      const account = MOCK_ACCOUNTS.find(
        (candidate) => candidate.user.email === email && candidate.password === password,
      )
      if (!account) throw new ApiError('Identifiants invalides', 401)
      markMockUsed()
      setToken(account.token)
      setUser(account.user)
      return
    }

    // Plus de secours caché sur 503/réseau (voir api/mock/with-fallback.ts) : une vraie
    // panne de connexion remonte telle quelle, jamais déguisée en connexion de démo réussie.
    const token = await loginRequest(email, password)
    setToken(token.access_token)
    setUser(await fetchMe())
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- hook partagé avec l'AuthProvider
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth doit être utilisé dans un AuthProvider')
  return ctx
}

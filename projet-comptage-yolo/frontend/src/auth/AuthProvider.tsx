import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { fetchMe, login as loginRequest } from '@/api/auth'
import { ApiError, isServiceUnavailable } from '@/api/client'
import type { UserOut } from '@/api/types'
import { MOCK_ACCOUNTS, mocksForced } from '@/api/mock'
import { markMockUsed } from '@/lib/mock-status'
import { setToken } from './token-store'

interface AuthContextValue {
  user: UserOut | null
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function findMockAccount(email: string, password: string) {
  return MOCK_ACCOUNTS.find(
    (account) => account.user.email === email && account.password === password,
  )
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserOut | null>(null)

  const login = useCallback(async (email: string, password: string) => {
    if (mocksForced()) {
      const account = findMockAccount(email, password)
      if (!account) throw new ApiError('Identifiants invalides', 401)
      markMockUsed()
      setToken(account.token)
      setUser(account.user)
      return
    }

    try {
      const token = await loginRequest(email, password)
      setToken(token.access_token)
      setUser(await fetchMe())
    } catch (error) {
      if (isServiceUnavailable(error)) {
        const account = findMockAccount(email, password)
        if (!account) {
          throw new ApiError('Serveur injoignable. Réessayez dans un instant.', 503)
        }
        markMockUsed()
        setToken(account.token)
        setUser(account.user)
        return
      }
      throw error
    }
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

import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { MOCK_USERS } from './mock'
import { withMockFallback } from './mock/with-fallback'
import type { UserOut } from './types'

/** GET /v1/admin/users : liste des comptes (réservé au rôle admin). */
export async function fetchAdminUsers(): Promise<UserOut[]> {
  return withMockFallback(
    async () => (await api.get<UserOut[]>('/v1/admin/users')).data,
    () => MOCK_USERS,
  )
}

export function useAdminUsers(enabled: boolean) {
  return useQuery({ queryKey: ['admin-users'], queryFn: fetchAdminUsers, enabled })
}

import { api } from './client'
import type { Token, UserOut } from './types'

/** POST /auth/token : OAuth2 form (`username` = e-mail, `password`). */
export async function login(email: string, password: string): Promise<Token> {
  const body = new URLSearchParams()
  body.set('username', email)
  body.set('password', password)
  const { data } = await api.post<Token>('/auth/token', body, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
  return data
}

/** GET /v1/me : profil du porteur du jeton. */
export async function fetchMe(): Promise<UserOut> {
  const { data } = await api.get<UserOut>('/v1/me')
  return data
}

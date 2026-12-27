import { describe, expect, it } from 'vitest'
import { checkProtection } from '@/lib/admin-protections'
import type { UserOutWithExtras } from '@/api/types'

const admin1: UserOutWithExtras = { id: 1, email: 'a1@x.ma', role: 'admin', active: true }
const admin2: UserOutWithExtras = { id: 2, email: 'a2@x.ma', role: 'admin', active: true }
const user1: UserOutWithExtras = { id: 3, email: 'u1@x.ma', role: 'user', active: true }

describe('checkProtection', () => {
  it('bloque la suppression de son propre compte', () => {
    const result = checkProtection('delete', admin1, [admin1, admin2, user1], 1)
    expect(result.blocked).toBe(true)
    expect(result.reason).toMatch(/propre compte/)
  })

  it('bloque la suppression du dernier administrateur', () => {
    const result = checkProtection('delete', admin1, [admin1, user1], 2)
    expect(result.blocked).toBe(true)
    expect(result.reason).toMatch(/dernier administrateur/)
  })

  it("autorise la suppression d'un administrateur quand il y en a un autre", () => {
    const result = checkProtection('delete', admin1, [admin1, admin2, user1], 2)
    expect(result.blocked).toBe(false)
  })

  it("autorise la suppression d'un utilisateur simple", () => {
    const result = checkProtection('delete', user1, [admin1, admin2, user1], 1)
    expect(result.blocked).toBe(false)
  })

  it('bloque la désactivation du dernier administrateur', () => {
    const result = checkProtection('deactivate', admin1, [admin1, user1], 999)
    expect(result.blocked).toBe(true)
    expect(result.reason).toMatch(/désactiver/)
  })

  it('bloque la rétrogradation du dernier administrateur', () => {
    const result = checkProtection('demote', admin1, [admin1, user1], 999)
    expect(result.blocked).toBe(true)
    expect(result.reason).toMatch(/rétrograder/)
  })

  it('bloque la rétrogradation de son propre compte même avec un autre admin présent', () => {
    const result = checkProtection('demote', admin1, [admin1, admin2], 1)
    expect(result.blocked).toBe(true)
    expect(result.reason).toMatch(/propre rôle/)
  })

  it("n'applique aucune protection à un utilisateur non-admin pour demote/deactivate", () => {
    expect(checkProtection('deactivate', user1, [admin1, user1], 999).blocked).toBe(false)
    expect(checkProtection('demote', user1, [admin1, user1], 999).blocked).toBe(false)
  })
})

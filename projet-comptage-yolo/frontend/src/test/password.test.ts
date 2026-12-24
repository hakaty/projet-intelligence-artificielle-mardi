import { describe, expect, it } from 'vitest'
import { generatePassword } from '@/lib/password'

describe('generatePassword', () => {
  it('génère un mot de passe de 16 caractères par défaut', () => {
    expect(generatePassword()).toHaveLength(16)
  })

  it('contient au moins une minuscule, une majuscule, un chiffre et un symbole', () => {
    const password = generatePassword()
    expect(password).toMatch(/[a-z]/)
    expect(password).toMatch(/[A-Z]/)
    expect(password).toMatch(/[0-9]/)
    expect(password).toMatch(/[!@#$%?]/)
  })

  it('ne contient pas de caractères ambigus (0/O, 1/l/I)', () => {
    const password = generatePassword(200)
    expect(password).not.toMatch(/[0O1lI]/)
  })

  it('génère des mots de passe différents à chaque appel', () => {
    expect(generatePassword()).not.toBe(generatePassword())
  })
})

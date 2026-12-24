const LOWER = 'abcdefghjkmnpqrstuvwxyz'
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const DIGIT = '23456789'
const SYMBOL = '!@#$%?'

/** Entier aléatoire uniforme dans [0, max) via le CSPRNG du navigateur (rejection sampling
 * pour éviter le biais modulo). */
function randomInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max
  const buf = new Uint32Array(1)
  let value: number
  do {
    crypto.getRandomValues(buf)
    value = buf[0]
  } while (value >= limit)
  return value % max
}

function pick(set: string): string {
  return set[randomInt(set.length)]
}

/** Mot de passe temporaire lisible (sans caractères ambigus 0/O, 1/l/I). */
export function generatePassword(length = 16): string {
  const required = [pick(LOWER), pick(UPPER), pick(DIGIT), pick(SYMBOL)]
  const all = LOWER + UPPER + DIGIT + SYMBOL
  const rest = Array.from({ length: Math.max(0, length - required.length) }, () => pick(all))
  const chars = [...required, ...rest]
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

import { z } from 'zod'
import type { CountOutExtras } from './types'

/**
 * Lecture défensive des champs optionnels de `JobOut.result` (pas encore livrés par
 * l'API, voir `docs/integration-front.md`). `.partial()` : chaque champ peut manquer.
 * `.passthrough()` : un champ futur inconnu ne fait pas échouer le parsing.
 */
const directionCountsSchema = z.object({ in: z.number(), out: z.number() })

const passageSchema = z.object({
  t_s: z.number(),
  label: z.string(),
  direction: z.enum(['in', 'out']),
})

const countOutExtrasSchema = z
  .object({
    by_class_direction: z.record(directionCountsSchema),
    passages: z.array(passageSchema),
    duration_s: z.number(),
    annotated_video_url: z.string(),
    speed_kmh: z.record(z.number()),
    processing_s: z.number(),
  })
  .partial()
  .passthrough()

/**
 * Extrait les extras connus d'un résultat brut ; renvoie {} si rien n'est exploitable.
 * L'API envoie `null` pour un champ non calculé (ex. `speed_kmh` sans calibration) : ces
 * champs sont retirés avant la validation, sinon un seul `null` ferait perdre tous les autres.
 */
export function parseResultExtras(raw: unknown): CountOutExtras {
  if (!raw || typeof raw !== 'object') return {}
  const present = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== null))
  const parsed = countOutExtrasSchema.safeParse(present)
  return parsed.success ? parsed.data : {}
}

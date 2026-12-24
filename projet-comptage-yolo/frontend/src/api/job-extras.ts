import { z } from 'zod'
import type { JobOutExtras } from './types'

/**
 * Lecture défensive des champs optionnels de `JobOut` (pas encore livrés par l'API côté
 * historique, voir `docs/integration-front.md`). Même principe qu'en F04
 * (`src/api/result-extras.ts`) : `.partial().passthrough()`.
 */
const jobOutExtrasSchema = z
  .object({
    created_at: z.string(),
    finished_at: z.string(),
    original_filename: z.string(),
    kind: z.enum(['video', 'image', 'camera']),
    model_version: z.string(),
    confidence: z.number(),
    media_purged: z.boolean(),
  })
  .partial()
  .passthrough()

export function parseJobExtras(raw: unknown): JobOutExtras {
  const parsed = jobOutExtrasSchema.safeParse(raw)
  return parsed.success ? parsed.data : {}
}

import { z } from 'zod'
import type { RagAskOutExtras } from './types'

/**
 * Lecture défensive des champs optionnels de `RagAskOut` (pas encore livrés par le RAG,
 * voir `docs/integration-front.md`). Même principe qu'en F04/F05 : `.partial().passthrough()`.
 */
const ragAskOutExtrasSchema = z
  .object({
    retrieved: z.number(),
    kept: z.number(),
    cited: z.number(),
  })
  .partial()
  .passthrough()

export function parseRagExtras(raw: unknown): RagAskOutExtras {
  const parsed = ragAskOutExtrasSchema.safeParse(raw)
  return parsed.success ? parsed.data : {}
}

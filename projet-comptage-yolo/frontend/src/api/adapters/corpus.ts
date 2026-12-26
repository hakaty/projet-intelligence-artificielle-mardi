import type { DocumentStatus, RagDocumentOut } from '@/api/types'

/**
 * Normalise un document du corpus RAG vers le format interne du front
 * (`RagDocumentOut`, voir `api/types.ts`), quel que soit le format reçu :
 * - celui de Mehdi (`rag/assistant/corpus_admin.py::list_documents`) : `name`,
 *   `status: "indexed" | "pending" | "running" | "error"`, `error`.
 * - celui déjà utilisé dans le front (mock, en attendant la route de Malak) :
 *   `title`, `status: "indexe" | "a_indexer" | "en_cours" | "erreur"`.
 *
 * Tant que `GET /v1/rag/documents` n'existe pas, `fetchRagDocuments` (api/admin.ts)
 * reste sur le mock ; cet adaptateur prépare le branchement du jour où Malak livre
 * la route, qui renverra vraisemblablement le format de Mehdi tel quel.
 */

const MEHDI_STATUS_TO_FRONT: Record<string, DocumentStatus> = {
  indexed: 'indexe',
  pending: 'a_indexer',
  running: 'en_cours',
  error: 'erreur',
}

const FRONT_STATUSES: DocumentStatus[] = ['indexe', 'a_indexer', 'en_cours', 'erreur']

function isFrontStatus(value: unknown): value is DocumentStatus {
  return typeof value === 'string' && (FRONT_STATUSES as string[]).includes(value)
}

function resolveStatus(raw: Record<string, unknown>): DocumentStatus {
  const status = raw.status
  if (typeof status === 'string' && status in MEHDI_STATUS_TO_FRONT) {
    return MEHDI_STATUS_TO_FRONT[status]
  }
  if (isFrontStatus(status)) return status
  return 'a_indexer'
}

/** Un seul document, dans l'un ou l'autre format. Renvoie `null` si rien d'exploitable. */
export function adaptRagDocument(raw: unknown): RagDocumentOut | null {
  if (!raw || typeof raw !== 'object') return null
  const doc = raw as Record<string, unknown>
  const title = doc.title ?? doc.name
  if (typeof doc.id !== 'string' || typeof title !== 'string') return null

  return {
    id: doc.id,
    title,
    source: typeof doc.source === 'string' ? doc.source : '',
    passages: typeof doc.passages === 'number' ? doc.passages : null,
    added_at: typeof doc.added_at === 'string' ? doc.added_at : '',
    status: resolveStatus(doc),
  }
}

/** Filtre silencieusement les entrées inexploitables plutôt que de faire planter l'écran. */
export function adaptRagDocuments(raw: unknown): RagDocumentOut[] {
  if (!Array.isArray(raw)) return []
  return raw.map(adaptRagDocument).filter((doc): doc is RagDocumentOut => doc !== null)
}

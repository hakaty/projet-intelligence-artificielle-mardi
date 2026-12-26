import { describe, expect, it } from 'vitest'
import { adaptRagDocument, adaptRagDocuments } from '@/api/adapters/corpus'

describe('adaptRagDocument — format de Mehdi (rag/assistant/corpus_admin.py)', () => {
  it('convertit name → title et les statuts anglais → statuts front', () => {
    const doc = adaptRagDocument({
      id: 'code-route-2024',
      name: 'Code de la route 2024',
      source: 'narsa.ma',
      passages: 42,
      added_at: '2026-10-01',
      status: 'indexed',
      error: null,
    })
    expect(doc).toEqual({
      id: 'code-route-2024',
      title: 'Code de la route 2024',
      source: 'narsa.ma',
      passages: 42,
      added_at: '2026-10-01',
      status: 'indexe',
    })
  })

  it.each([
    ['pending', 'a_indexer'],
    ['running', 'en_cours'],
    ['error', 'erreur'],
    ['indexed', 'indexe'],
  ] as const)('statut Mehdi "%s" → statut front "%s"', (mehdiStatus, frontStatus) => {
    const doc = adaptRagDocument({
      id: 'x',
      name: 'X',
      source: 'Y',
      passages: null,
      added_at: '2026-10-01',
      status: mehdiStatus,
    })
    expect(doc?.status).toBe(frontStatus)
  })

  it('passages null (document pas encore indexé) reste null', () => {
    const doc = adaptRagDocument({
      id: 'x',
      name: 'X',
      source: 'Y',
      passages: null,
      added_at: '2026-10-01',
      status: 'pending',
    })
    expect(doc?.passages).toBeNull()
  })
})

describe('adaptRagDocument — format actuel du front (mock)', () => {
  it('passe un document déjà au format front sans le changer', () => {
    const doc = adaptRagDocument({
      id: 'doc-1',
      title: 'Décret 2-10-420',
      source: 'Ajout manuel',
      passages: 12,
      added_at: '2026-10-05',
      status: 'en_cours',
    })
    expect(doc).toEqual({
      id: 'doc-1',
      title: 'Décret 2-10-420',
      source: 'Ajout manuel',
      passages: 12,
      added_at: '2026-10-05',
      status: 'en_cours',
    })
  })
})

describe('adaptRagDocument — entrées invalides', () => {
  it('renvoie null sans titre/nom exploitable', () => {
    expect(adaptRagDocument({ id: 'x', source: 'Y', status: 'indexed' })).toBeNull()
  })

  it('renvoie null sans id', () => {
    expect(adaptRagDocument({ name: 'X', status: 'indexed' })).toBeNull()
  })

  it('renvoie null pour une valeur non objet', () => {
    expect(adaptRagDocument(null)).toBeNull()
    expect(adaptRagDocument('texte')).toBeNull()
  })

  it('statut inconnu : replie sur "a_indexer" plutôt que de planter', () => {
    const doc = adaptRagDocument({ id: 'x', name: 'X', status: 'mystere' })
    expect(doc?.status).toBe('a_indexer')
  })
})

describe('adaptRagDocuments', () => {
  it('convertit une liste mixte (deux formats) et ignore les entrées invalides', () => {
    const docs = adaptRagDocuments([
      { id: 'a', name: 'A (Mehdi)', source: 'S', passages: 5, added_at: '2026-10-01', status: 'indexed' },
      { id: 'b', title: 'B (front)', source: 'S', passages: null, added_at: '2026-10-02', status: 'erreur' },
      { source: 'sans id ni titre' },
    ])
    expect(docs).toHaveLength(2)
    expect(docs[0].title).toBe('A (Mehdi)')
    expect(docs[1].title).toBe('B (front)')
  })

  it("renvoie [] si l'entrée n'est pas un tableau", () => {
    expect(adaptRagDocuments(undefined)).toEqual([])
    expect(adaptRagDocuments({})).toEqual([])
  })
})

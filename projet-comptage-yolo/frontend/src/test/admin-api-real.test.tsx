import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { fetchAdminUsers, fetchRagDocuments, fetchRagStatus, useAddRagDocument } from '@/api/admin'

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient()
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

/**
 * Hors VITE_USE_MOCKS=true, admin.ts doit appeler les vraies routes (PR #46-48 de Malak
 * fusionnées) plutôt que de simuler localement — c'était le principal écart trouvé lors
 * de l'audit F09b (mutations comptes/corpus 100 % mockées malgré les routes réelles).
 */
describe('api/admin — appels réels (hors mocks)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('fetchAdminUsers appelle GET /v1/admin/users', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: [{ id: 1, email: 'a@b.c', role: 'user', active: true }] })
    const users = await fetchAdminUsers()
    expect(get).toHaveBeenCalledWith('/v1/admin/users')
    expect(users).toEqual([{ id: 1, email: 'a@b.c', role: 'user', active: true }])
  })

  it('fetchRagDocuments appelle GET /v1/rag/documents et adapte le format de Mehdi', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({
      data: [{ id: 'doc-1', name: 'texte.pdf', status: 'indexed' }],
    })
    const docs = await fetchRagDocuments()
    expect(get).toHaveBeenCalledWith('/v1/rag/documents')
    expect(docs).toEqual([{ id: 'doc-1', title: 'texte.pdf', source: '', passages: null, added_at: '', status: 'indexe' }])
  })

  it('fetchRagStatus appelle GET /v1/rag/status', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: { state: 'idle', quality: { recall_at_5: 0.9 } } })
    const status = await fetchRagStatus()
    expect(get).toHaveBeenCalledWith('/v1/rag/status')
    expect(status.quality?.recall_at_5).toBe(0.9)
  })

  it("useAddRagDocument envoie un multipart {file, name} à POST /v1/rag/documents", async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: { id: 'doc-2', name: 'x.pdf', status: 'pending' } })

    const { result } = renderHook(() => useAddRagDocument(), { wrapper })
    const file = new File(['contenu'], 'x.pdf', { type: 'application/pdf' })
    result.current.mutate(file)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(post).toHaveBeenCalledWith('/v1/rag/documents', expect.any(FormData))
    const form = post.mock.calls[0][1] as FormData
    expect(form.get('file')).toBe(file)
    expect(form.get('name')).toBe('x.pdf')
  })
})

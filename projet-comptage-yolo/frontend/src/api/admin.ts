import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { api } from './client'
import { adaptRagDocument, adaptRagDocuments } from './adapters/corpus'
import { markMockUsed } from '@/lib/mock-status'
import { MOCK_ADMIN_USERS, MOCK_RAG_DOCUMENTS, MOCK_RAG_STATUS, MOCK_SERVICE_STATUSES, mocksForced } from './mock'
import { withMockFallback } from './mock/with-fallback'
import type { DocumentStatus, RagDocumentOut, RagStatusOut, Role, ServiceStatusOut, UserOutWithExtras } from './types'

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

const ADMIN_USERS_KEY = ['admin-users'] as const
const RAG_DOCUMENTS_KEY = ['rag-documents'] as const
const RAG_STATUS_KEY = ['rag-status'] as const

/* ------------------------------------------------------------------ */
/* Comptes                                                             */
/* ------------------------------------------------------------------ */

export async function fetchAdminUsers(): Promise<UserOutWithExtras[]> {
  return withMockFallback(
    async () => (await api.get<UserOutWithExtras[]>('/v1/admin/users')).data,
    () => MOCK_ADMIN_USERS,
  )
}

export function useAdminUsers() {
  return useQuery({ queryKey: ADMIN_USERS_KEY, queryFn: fetchAdminUsers })
}

export interface CreateUserInput {
  /** Pas de champ « nom complet » dans l'API (`UserOut` : id, email, role, active) : jamais envoyé. */
  name?: string
  email: string
  role: Role
  password: string
}

/** POST /v1/admin/users {email, password, role} → 201 UserOut. */
export function useCreateAdminUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateUserInput): Promise<UserOutWithExtras> =>
      withMockFallback(
        async () =>
          (
            await api.post<UserOutWithExtras>('/v1/admin/users', {
              email: input.email,
              password: input.password,
              role: input.role,
            })
          ).data,
        async () => {
          markMockUsed()
          await delay(500)
          return {
            id: Date.now(),
            name: input.name,
            email: input.email,
            role: input.role,
            active: true,
            created_at: new Date().toISOString(),
            analyses_count: 0,
          }
        },
      ),
    onSuccess: (created) => {
      if (mocksForced()) {
        queryClient.setQueryData<UserOutWithExtras[]>(ADMIN_USERS_KEY, (current) => [...(current ?? []), created])
      } else {
        void queryClient.invalidateQueries({ queryKey: ADMIN_USERS_KEY })
      }
    },
  })
}

export function useUpdateAdminUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: number
      patch: Partial<Pick<UserOutWithExtras, 'name' | 'email' | 'role' | 'active'>>
    }) =>
      withMockFallback(
        async () =>
          (
            await api.patch<UserOutWithExtras>(`/v1/admin/users/${input.id}`, {
              email: input.patch.email,
              role: input.patch.role,
              active: input.patch.active,
            })
          ).data,
        async () => {
          markMockUsed()
          await delay(400)
          return input.patch
        },
      ),
    onSuccess: (updated, input) => {
      if (mocksForced()) {
        queryClient.setQueryData<UserOutWithExtras[]>(ADMIN_USERS_KEY, (current) =>
          (current ?? []).map((u) => (u.id === input.id ? { ...u, ...updated } : u)),
        )
      } else {
        void queryClient.invalidateQueries({ queryKey: ADMIN_USERS_KEY })
      }
    },
  })
}

/** DELETE /v1/admin/users/{id} → 204 (404, 409 propre compte / dernier admin). */
export function useDeleteAdminUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) =>
      withMockFallback(
        async () => {
          await api.delete(`/v1/admin/users/${id}`)
          return id
        },
        async () => {
          markMockUsed()
          await delay(400)
          return id
        },
      ),
    onSuccess: (id) => {
      if (mocksForced()) {
        queryClient.setQueryData<UserOutWithExtras[]>(ADMIN_USERS_KEY, (current) => (current ?? []).filter((u) => u.id !== id))
      } else {
        void queryClient.invalidateQueries({ queryKey: ADMIN_USERS_KEY })
      }
    },
  })
}

/** POST /v1/admin/users/{id}/reset-password → {password} généré par le serveur, affiché une seule fois. */
export function useResetAdminPassword() {
  return useMutation({
    mutationFn: async (id: number): Promise<{ password: string }> =>
      withMockFallback(
        async () => (await api.post<{ password: string }>(`/v1/admin/users/${id}/reset-password`)).data,
        async () => {
          markMockUsed()
          await delay(500)
          const { generatePassword } = await import('@/lib/password')
          return { password: generatePassword() }
        },
      ),
  })
}

/* ------------------------------------------------------------------ */
/* Corpus RAG                                                         */
/* ------------------------------------------------------------------ */

/** GET /v1/rag/documents (admin, réel) : format de Mehdi, adapté via `adaptRagDocuments`. */
export async function fetchRagDocuments(): Promise<RagDocumentOut[]> {
  return withMockFallback(
    async () => adaptRagDocuments((await api.get('/v1/rag/documents')).data),
    () => MOCK_RAG_DOCUMENTS,
  )
}

export function useRagDocuments() {
  return useQuery({ queryKey: RAG_DOCUMENTS_KEY, queryFn: fetchRagDocuments })
}

/** GET /v1/rag/status (admin, réel) : état de réindexation + `quality`. 503 si module absent. */
export async function fetchRagStatus(): Promise<RagStatusOut> {
  return withMockFallback(
    async () => (await api.get<RagStatusOut>('/v1/rag/status')).data,
    () => MOCK_RAG_STATUS,
  )
}

const REINDEX_POLL_MS = 2000

/** Interrogé en boucle tant qu'une réindexation tourne ; à la fin, la liste est relue. */
export function useRagStatus() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: RAG_STATUS_KEY,
    queryFn: fetchRagStatus,
    retry: false,
    refetchInterval: (q) => (q.state.data?.state === 'running' ? REINDEX_POLL_MS : false),
  })

  const running = query.data?.state === 'running'
  const wasRunning = useRef(false)
  useEffect(() => {
    if (wasRunning.current && !running) void queryClient.invalidateQueries({ queryKey: RAG_DOCUMENTS_KEY })
    wasRunning.current = running
  }, [running, queryClient])

  return query
}

function randomPassageCount(): number {
  return 40 + Math.floor(Math.random() * 300)
}

/** POST /v1/rag/documents (admin, réel) : multipart {file, name} → 201. */
export function useAddRagDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (file: File): Promise<RagDocumentOut> =>
      withMockFallback(
        async () => {
          const form = new FormData()
          form.append('file', file)
          form.append('name', file.name)
          const response = await api.post('/v1/rag/documents', form)
          return (
            adaptRagDocument(response.data) ?? {
              id: `doc-${Date.now()}`,
              title: file.name,
              source: 'Ajout manuel',
              passages: null,
              added_at: new Date().toISOString(),
              status: 'a_indexer' as DocumentStatus,
            }
          )
        },
        async () => {
          markMockUsed()
          await delay(300)
          return {
            id: `doc-${Date.now()}`,
            title: file.name,
            source: 'Ajout manuel',
            passages: null,
            added_at: new Date().toISOString(),
            status: 'en_cours' as DocumentStatus,
          }
        },
      ),
    onSuccess: (doc) => {
      if (!mocksForced()) {
        void queryClient.invalidateQueries({ queryKey: RAG_DOCUMENTS_KEY })
        return
      }
      queryClient.setQueryData<RagDocumentOut[]>(RAG_DOCUMENTS_KEY, (current) => [doc, ...(current ?? [])])
      // Indexation simulée : termine après un court délai (visible dans les tests via l'état "En cours").
      setTimeout(() => {
        queryClient.setQueryData<RagDocumentOut[]>(RAG_DOCUMENTS_KEY, (current) =>
          (current ?? []).map((d) => (d.id === doc.id ? { ...d, status: 'indexe', passages: randomPassageCount() } : d)),
        )
      }, 2000)
    },
  })
}

/** DELETE /v1/rag/documents/{doc_id} → 204 (404, 409). */
export function useDeleteRagDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      withMockFallback(
        async () => {
          await api.delete(`/v1/rag/documents/${encodeURIComponent(id)}`)
          return id
        },
        async () => {
          markMockUsed()
          await delay(300)
          return id
        },
      ),
    onSuccess: (id) => {
      if (mocksForced()) {
        queryClient.setQueryData<RagDocumentOut[]>(RAG_DOCUMENTS_KEY, (current) => (current ?? []).filter((d) => d.id !== id))
      } else {
        void queryClient.invalidateQueries({ queryKey: RAG_DOCUMENTS_KEY })
      }
    },
  })
}

/** POST /v1/rag/documents/reindex → 202 avec l'état de la réindexation (sans `quality`). */
export function useReindexAllDocuments() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () =>
      withMockFallback(
        async (): Promise<RagStatusOut | null> =>
          (await api.post<RagStatusOut>('/v1/rag/documents/reindex')).data,
        async () => {
          markMockUsed()
          await delay(300)
          return null
        },
      ),
    onSuccess: (status) => {
      if (!mocksForced()) {
        if (status) {
          queryClient.setQueryData<RagStatusOut>(RAG_STATUS_KEY, (current) => ({ ...current, ...status }))
        }
        void queryClient.invalidateQueries({ queryKey: RAG_DOCUMENTS_KEY })
        void queryClient.invalidateQueries({ queryKey: RAG_STATUS_KEY })
        return
      }
      queryClient.setQueryData<RagDocumentOut[]>(RAG_DOCUMENTS_KEY, (current) =>
        (current ?? []).map((d) => (d.status === 'erreur' ? d : { ...d, status: 'en_cours' as DocumentStatus })),
      )
      setTimeout(() => {
        queryClient.setQueryData<RagDocumentOut[]>(RAG_DOCUMENTS_KEY, (current) =>
          (current ?? []).map((d) => (d.status === 'en_cours' ? { ...d, status: 'indexe' as DocumentStatus } : d)),
        )
      }, 2000)
    },
  })
}

/* ------------------------------------------------------------------ */
/* Supervision                                                        */
/* ------------------------------------------------------------------ */

/**
 * Aucune route `/v1/admin/status` aujourd'hui (proposée dans `integration-front.md`) :
 * contrairement aux autres écrans, on n'affiche PAS de valeur simulée comme si elle
 * était réelle hors mode mock explicite — un état de service inventé serait trompeur.
 * En mode mock (dev, tests) : valeurs de la maquette. Sinon : « Inconnu » (gris).
 */
export async function fetchServiceStatuses(): Promise<ServiceStatusOut[]> {
  if (mocksForced()) {
    markMockUsed()
    await delay(200)
    return MOCK_SERVICE_STATUSES
  }
  return MOCK_SERVICE_STATUSES.map((service) => ({ ...service, state: 'inconnu', detail: null, checked_at: null }))
}

export function useServiceStatuses() {
  return useQuery({
    queryKey: ['service-statuses'],
    queryFn: fetchServiceStatuses,
    refetchInterval: 30_000,
  })
}

/** POST /v1/admin/purge (réel) : purge des médias de plus de 24 h. */
export async function purgeMedia(): Promise<{ deleted: number }> {
  return withMockFallback(
    async () => (await api.post<{ deleted: number }>('/v1/admin/purge')).data,
    async () => {
      await delay(600)
      return { deleted: Math.floor(Math.random() * 5) }
    },
  )
}

export function usePurgeMedia() {
  return useMutation({ mutationFn: purgeMedia })
}

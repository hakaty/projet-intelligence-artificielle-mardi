import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import { adaptRagDocuments } from './adapters/corpus'
import { generatePassword } from '@/lib/password'
import { markMockUsed } from '@/lib/mock-status'
import { MOCK_ADMIN_USERS, MOCK_RAG_DOCUMENTS, MOCK_SERVICE_STATUSES, mocksForced } from './mock'
import { withMockFallback } from './mock/with-fallback'
import type { DocumentStatus, RagDocumentOut, Role, ServiceStatusOut, UserOutWithExtras } from './types'

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

const ADMIN_USERS_KEY = ['admin-users'] as const
const RAG_DOCUMENTS_KEY = ['rag-documents'] as const

/* ------------------------------------------------------------------ */
/* Comptes                                                             */
/* ------------------------------------------------------------------ */

/** GET /v1/admin/users (réel) : {id, email, role} seulement — voir `MOCK_ADMIN_USERS`
 * pour les champs proposés (nom, statut, dates) affichés par cet écran. */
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
  name?: string
  email: string
  role: Role
  password: string
}

/**
 * Aucune route de création n'existe aujourd'hui (voir `docs/integration-front.md`) :
 * simulation locale sur le cache TanStack Query, toujours marquée « Données simulées ».
 * `name` est envoyé si fourni, tel que proposé à Malak ; l'API réelle l'ignorera tant
 * qu'elle ne l'accepte pas, sans faire échouer la création.
 */
export function useCreateAdminUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateUserInput): Promise<UserOutWithExtras> => {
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
    onSuccess: (created) => {
      queryClient.setQueryData<UserOutWithExtras[]>(ADMIN_USERS_KEY, (current) => [...(current ?? []), created])
    },
  })
}

export function useUpdateAdminUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: number; patch: Partial<Pick<UserOutWithExtras, 'name' | 'email' | 'role' | 'active'>> }) => {
      markMockUsed()
      await delay(400)
      return input
    },
    onSuccess: ({ id, patch }) => {
      queryClient.setQueryData<UserOutWithExtras[]>(ADMIN_USERS_KEY, (current) =>
        (current ?? []).map((u) => (u.id === id ? { ...u, ...patch } : u)),
      )
    },
  })
}

export function useDeleteAdminUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      markMockUsed()
      await delay(400)
      return id
    },
    onSuccess: (id) => {
      queryClient.setQueryData<UserOutWithExtras[]>(ADMIN_USERS_KEY, (current) => (current ?? []).filter((u) => u.id !== id))
    },
  })
}

/** Le mot de passe généré n'est renvoyé qu'ici, une seule fois : jamais journalisé. */
export function useResetAdminPassword() {
  return useMutation({
    mutationFn: async (id: number): Promise<{ password: string }> => {
      markMockUsed()
      await delay(500)
      void id
      return { password: generatePassword() }
    },
  })
}

/* ------------------------------------------------------------------ */
/* Corpus RAG                                                         */
/* ------------------------------------------------------------------ */

/** Aucune route `/v1/rag/documents` aujourd'hui (Mehdi) : toujours mock. */
export async function fetchRagDocuments(): Promise<RagDocumentOut[]> {
  return withMockFallback(
    // adaptRagDocuments : accepte le format de Mehdi (name, status indexed/pending/running/
    // error) tel quel, au cas où la route livrée par Malak le renvoie sans transformation.
    async () => adaptRagDocuments((await api.get('/v1/rag/documents')).data),
    () => MOCK_RAG_DOCUMENTS,
  )
}

export function useRagDocuments() {
  return useQuery({ queryKey: RAG_DOCUMENTS_KEY, queryFn: fetchRagDocuments })
}

function randomPassageCount(): number {
  return 40 + Math.floor(Math.random() * 300)
}

export function useAddRagDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (file: File): Promise<RagDocumentOut> => {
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
    onSuccess: (doc) => {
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

export function useDeleteRagDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      markMockUsed()
      await delay(300)
      return id
    },
    onSuccess: (id) => {
      queryClient.setQueryData<RagDocumentOut[]>(RAG_DOCUMENTS_KEY, (current) => (current ?? []).filter((d) => d.id !== id))
    },
  })
}

export function useReindexAllDocuments() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      markMockUsed()
      await delay(300)
    },
    onSuccess: () => {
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

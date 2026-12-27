import { ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ApiError } from '@/api/client'
import { useAskRag } from '@/api/rag'
import type { SourceOutWithExtras } from '@/api/types'
import { Composer } from '@/components/assistant/composer'
import { ConversationSidebar, type ConversationSummary } from '@/components/assistant/conversation-sidebar'
import { LinkedAnalysisCard } from '@/components/assistant/linked-analysis-card'
import { AssistantBubble, UserBubble, type AssistantMessageData, type ChatMessage } from '@/components/assistant/message'
import { PageHeader } from '@/components/layout/page-header'

interface Conversation {
  id: string
  title: string
  messages: ChatMessage[]
}

interface LinkedAnalysis {
  fileName: string
  summary: string
}

interface AssistantNavState {
  prefill?: string
  context?: LinkedAnalysis
}

const SUGGESTIONS = ['Limites de vitesse en ville', 'Priorité au rond-point', 'Catégories de permis poids lourd']

function makeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `id-${Math.random().toString(36).slice(2)}`
}

export function AssistantPage() {
  const location = useLocation()
  const askMutation = useAskRag()

  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [linkedContext, setLinkedContext] = useState<LinkedAnalysis | null>(null)
  const [pendingError, setPendingError] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')

  const lastRequestRef = useRef<{ convId: string; question: string; context?: string } | null>(null)

  useEffect(() => {
    const navState = location.state as AssistantNavState | null
    if (navState?.prefill) setDraft(navState.prefill)
    if (navState?.context) setLinkedContext(navState.context)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lu une seule fois à l'arrivée sur l'écran
  }, [])

  const active = conversations.find((c) => c.id === activeId) ?? null

  function appendMessage(convId: string, message: ChatMessage) {
    setConversations((cs) => cs.map((c) => (c.id === convId ? { ...c, messages: [...c.messages, message] } : c)))
  }

  function runAsk(convId: string, question: string, context?: string) {
    setPendingError(null)
    askMutation.mutate(
      { question, context },
      {
        onSuccess: (result) => {
          const sources: SourceOutWithExtras[] = result.sources
          const assistantMessage: AssistantMessageData = {
            id: makeId(),
            role: 'assistant',
            text: result.answer,
            sources,
            extras: { retrieved: result.retrieved, kept: result.kept, cited: result.cited },
          }
          appendMessage(convId, assistantMessage)
          setAnnouncement(
            sources.length > 0
              ? `Réponse reçue, ${sources.length} source${sources.length > 1 ? 's' : ''} citée${sources.length > 1 ? 's' : ''}.`
              : 'Réponse reçue : pas de source assez pertinente.',
          )
        },
        onError: (error) => {
          const status = error instanceof ApiError ? error.status : undefined
          setPendingError(
            status === 429
              ? 'Trop de requêtes : patientez un instant puis réessayez.'
              : status === 503
                ? 'L’assistant est momentanément indisponible. Réessayez plus tard.'
                : 'Impossible de contacter l’assistant. Vérifiez votre connexion puis réessayez.',
          )
        },
      },
    )
  }

  function handleSend() {
    const question = draft.trim()
    if (!question) return

    let convId = activeId
    if (!convId) {
      convId = makeId()
      setConversations((cs) => [{ id: convId!, title: question, messages: [] }, ...cs])
      setActiveId(convId)
    }

    appendMessage(convId, { id: makeId(), role: 'user', text: question })
    setDraft('')

    const context = linkedContext ? `${linkedContext.summary} (${linkedContext.fileName})` : undefined
    lastRequestRef.current = { convId, question, context }
    runAsk(convId, question, context)
  }

  function handleRetry() {
    const last = lastRequestRef.current
    if (last) runAsk(last.convId, last.question, last.context)
  }

  function handleNewConversation() {
    setActiveId(null)
    setDraft('')
    setPendingError(null)
  }

  function handleSelectConversation(id: string) {
    setActiveId(id)
    setDraft('')
    setPendingError(null)
  }

  const conversationSummaries: ConversationSummary[] = conversations.map((c) => ({ id: c.id, title: c.title }))

  return (
    <>
      <PageHeader
        breadcrumb="Assistant / Code de la route marocain"
        title="Assistant"
        actions={
          <span className="hidden items-center gap-2 text-[13px] text-mut md:flex">
            <ShieldCheck aria-hidden="true" size={16} />
            Réponses en français, toujours sourcées
          </span>
        }
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 md:grid-cols-[260px_minmax(0,1fr)]">
        <ConversationSidebar
          conversations={conversationSummaries}
          activeId={activeId}
          onSelect={handleSelectConversation}
          onNew={handleNewConversation}
        />

        <section aria-label="Conversation" className="flex min-w-0 flex-col gap-4">
          {linkedContext && (
            <LinkedAnalysisCard
              fileName={linkedContext.fileName}
              summary={linkedContext.summary}
              onRemove={() => setLinkedContext(null)}
            />
          )}

          <div className="flex flex-1 flex-col gap-5 py-2">
            {active?.messages.map((message) =>
              message.role === 'user' ? (
                <UserBubble key={message.id} text={message.text} />
              ) : (
                <AssistantBubble key={message.id} message={message} />
              ),
            )}
          </div>

          <div aria-live="polite" className="sr-only">
            {announcement}
          </div>

          {askMutation.isPending && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 rounded-control px-3.5 py-2.5 text-[13px]"
              style={{ background: 'var(--lanes)' }}
            >
              Recherche dans les documents…
            </div>
          )}

          {pendingError && (
            <div role="alert" className="flex items-center gap-3 rounded-control border border-ln bg-s1 px-3.5 py-2.5 text-[13px]">
              <span className="flex-1" style={{ color: 'var(--ko)' }}>
                {pendingError}
              </span>
              <button type="button" onClick={handleRetry} className="min-h-9 rounded-control px-3 font-semibold hover:bg-s2">
                Réessayer
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => setDraft(`${label} ?`)}
                className="min-h-10 rounded-full border border-ls bg-s1 px-3.5 text-[13px] font-semibold"
              >
                {label}
              </button>
            ))}
          </div>

          <Composer draft={draft} onDraftChange={setDraft} onSend={handleSend} sending={askMutation.isPending} />

          <p className="m-0 text-center text-xs text-mut">
            L'assistant ne reçoit jamais vos vidéos. Votre voix est transcrite sur notre serveur puis supprimée
            aussitôt : seul le texte est gardé.
          </p>
        </section>
      </div>
    </>
  )
}

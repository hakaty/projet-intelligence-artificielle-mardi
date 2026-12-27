import { FileText, Plus } from 'lucide-react'
import { mocksForced } from '@/api/mock'

export interface ConversationSummary {
  id: string
  title: string
}

export function ConversationSidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
}: {
  conversations: ConversationSummary[]
  activeId: string | null
  onSelect: (id: string) => void
  onNew: () => void
}) {
  return (
    <aside aria-label="Conversations" className="flex flex-col gap-4">
      <button
        type="button"
        onClick={onNew}
        className="flex min-h-11 items-center justify-center gap-2 rounded-control border border-ls bg-s1 text-[13px] font-semibold hover:bg-s2"
      >
        <Plus aria-hidden="true" size={16} />
        Nouvelle question
      </button>

      <span className="px-1 text-[11px] leading-4 font-semibold tracking-[0.08em] text-mut uppercase">Récentes</span>

      <nav className="flex flex-col gap-1">
        {conversations.length === 0 && (
          <p className="px-3 text-xs text-mut">Vos questions de cette session apparaîtront ici.</p>
        )}
        {conversations.map((conv) => (
          <button
            key={conv.id}
            type="button"
            onClick={() => onSelect(conv.id)}
            aria-current={conv.id === activeId ? 'true' : undefined}
            className="flex min-h-14 flex-col items-start gap-0.5 rounded-control px-3 py-2 text-left"
            style={conv.id === activeId ? { background: 'var(--s1)', boxShadow: 'var(--shsm)' } : undefined}
          >
            <span className="line-clamp-1 text-[13px] font-semibold text-ink">{conv.title}</span>
            <span className="text-xs text-mut">aujourd’hui</span>
          </button>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-1.5 rounded-card bg-s2 p-4 text-xs leading-[18px] text-mut">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          <FileText aria-hidden="true" size={16} />
          {mocksForced() ? 'Corpus v4' : 'Corpus réglementaire'}
        </span>
        {/* Version et nombre de passages réels : réservés aux administrateurs (GET /v1/rag/status). */}
        {mocksForced()
          ? 'Loi 52-05 (modifiée par la loi 116-14), décret 2-10-420, guides NARSA. 1 042 passages indexés.'
          : 'Textes du Code de la route ajoutés par les administrateurs.'}
      </div>
    </aside>
  )
}

import { MessageSquare } from 'lucide-react'

/** Écran vide (aucune question posée) : bloc centré + suggestions en cartes. */
export function AssistantEmptyState({
  suggestions,
  onPick,
}: {
  suggestions: readonly string[]
  onPick: (label: string) => void
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
      <span className="flex size-14 items-center justify-center rounded-control bg-lanes text-lanek">
        <MessageSquare aria-hidden="true" size={24} />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="m-0 text-xl font-semibold">Posez une question sur le Code de la route marocain</h2>
        <p className="m-0 text-[13px] text-mut">Réponses sourcées, ou abstention franche si le corpus ne traite pas le sujet.</p>
      </div>
      <div className="grid w-full max-w-xl grid-cols-1 gap-3 sm:grid-cols-3">
        {suggestions.map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => onPick(label)}
            className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-card border border-ls bg-s1 p-4 text-center text-[13px] font-semibold text-ink shadow-sm hover:bg-s2"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

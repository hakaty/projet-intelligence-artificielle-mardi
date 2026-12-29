import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AssistantMark } from './message'

const ETAPES = ['Recherche des articles', 'Sélection des passages', 'Rédaction de la réponse'] as const
const SECONDES_PAR_ETAPE = 3
const SEUIL_NOTE_PREMIERE_QUESTION = 20 // s : les modèles (encodeur, reranker) peuvent mettre jusqu'à une minute

/** Bulle d'attente pendant une question : étapes qui s'enchaînent, compteur, note après 20 s. */
export function ThinkingBubble() {
  const [secondes, setSecondes] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setSecondes((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [])

  const etape = ETAPES[Math.min(ETAPES.length - 1, Math.floor(secondes / SECONDES_PAR_ETAPE))]

  return (
    <div role="status" aria-live="polite" className="flex max-w-[88%] gap-3">
      <AssistantMark />
      <div className="flex flex-1 flex-col gap-2 rounded-[4px_16px_16px_16px] border border-ln bg-s1 p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Loader2 aria-hidden="true" size={16} className="animate-spin text-mut" />
          <span className="text-[15px] font-semibold text-ink">{etape}</span>
          <span className="ml-auto font-mono text-xs text-mut">{secondes}s</span>
        </div>
        {secondes >= SEUIL_NOTE_PREMIERE_QUESTION && (
          <p className="m-0 text-xs text-mut">
            La première question charge les modèles : cela peut prendre jusqu'à une minute.
          </p>
        )}
      </div>
    </div>
  )
}

import { FlaskConical } from 'lucide-react'
import { useMockActive } from '@/lib/mock-status'

/** Bandeau discret affiché quand l'écran courant utilise des données simulées. */
export function MockBanner() {
  const active = useMockActive()
  if (!active) return null

  return (
    <div className="flex items-center gap-2 rounded-control border border-ln bg-s2 px-3 py-1.5 text-[13px] font-semibold text-mut">
      <FlaskConical aria-hidden="true" size={14} />
      Données simulées
    </div>
  )
}

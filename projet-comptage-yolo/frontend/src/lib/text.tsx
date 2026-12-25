import type { ReactNode } from 'react'
import { Sep } from '@/components/ui/sep'

/** Découpe une chaîne « A · B · C » et insère un <Sep /> espacé entre chaque
 * segment, au lieu du caractère « · » brut (voir components/ui/sep.tsx). */
export function withMidDots(text: string): ReactNode[] {
  const parts = text.split('·').map((part) => part.trim())
  return parts.flatMap((part, index) => (index === 0 ? [part] : [<Sep key={`sep-${index}`} />, part]))
}

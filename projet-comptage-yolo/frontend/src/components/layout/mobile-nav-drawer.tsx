import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { SidebarContent } from './sidebar'

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Tiroir de navigation (mobile, < 768 px) : même contenu que la barre latérale fixe,
 * ouvert depuis `MobileHeader`. Échap ferme, piège du focus, focus rendu au bouton. */
export function MobileNavDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null)
  const previouslyFocused = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    previouslyFocused.current = document.activeElement as HTMLElement | null
    const panel = panelRef.current
    panel?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key === 'Tab' && panel) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
        if (items.length === 0) return
        const first = items[0]
        const last = items[items.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previouslyFocused.current?.focus()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-30 flex md:hidden"
      style={{ background: 'var(--scrim)' }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        className="page-fade-in relative flex h-full w-72 max-w-[85vw] flex-col gap-6 overflow-y-auto border-r border-ln bg-s1 px-3 py-6 shadow-lg"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le menu"
          className="absolute top-4 right-3 flex size-10 items-center justify-center rounded-control text-mut hover:bg-s2"
        >
          <X aria-hidden="true" size={18} />
        </button>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>
  )
}

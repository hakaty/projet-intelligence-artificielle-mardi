import { Menu } from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'

/** En-tête compacte (< 768 px) : logo, menu (tiroir de navigation), thème. Remplace la
 * barre latérale fixe sur mobile, voir `Mobile.png`. */
export function MobileHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  return (
    <header className="sticky top-0 z-10 flex min-h-14 items-center justify-between gap-3 border-b border-ln bg-s1 px-4 py-2 md:hidden">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Ouvrir le menu"
        className="flex size-11 items-center justify-center rounded-control text-ink hover:bg-s2"
      >
        <Menu aria-hidden="true" size={20} />
      </button>
      <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
        <span
          aria-hidden="true"
          className="flex size-7 flex-col items-center justify-center gap-[2px] rounded-control bg-ink"
        >
          <span className="h-[2px] w-3 rounded-xs bg-lane" />
          <span className="h-[2px] w-3 rounded-xs bg-lane opacity-55" />
          <span className="h-[2px] w-3 rounded-xs bg-lane opacity-25" />
        </span>
        Comptage YOLO
      </span>
      <ThemeToggle />
    </header>
  )
}

import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/lib/theme'

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const isNight = theme === 'nuit'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isNight}
      aria-label={isNight ? 'Activer le thème jour' : 'Activer le thème nuit'}
      className="flex size-11 items-center justify-center rounded-control border border-ln bg-s1 text-mut transition-colors duration-150 hover:bg-s2 hover:text-ink"
    >
      {isNight ? <Sun aria-hidden="true" size={18} /> : <Moon aria-hidden="true" size={18} />}
    </button>
  )
}

import { MoreVertical } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

export interface MenuAction {
  label: string
  onSelect: () => void
  destructive?: boolean
  disabled?: boolean
  disabledReason?: string
}

/** Menu « … » accessible (WAI-ARIA menu button) : Entrée/Espace/flèche bas ouvre,
 * flèches naviguent, Échap ferme et rend le focus au bouton déclencheur. */
export function RowActionMenu({ actions, label = 'Actions' }: { actions: MenuAction[]; label?: string }) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    if (open) itemRefs.current[activeIndex]?.focus()
  }, [open, activeIndex])

  useEffect(() => {
    if (!open) return
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  function closeMenu() {
    setOpen(false)
    buttonRef.current?.focus()
  }

  function toggleMenu() {
    if (open) {
      closeMenu()
    } else {
      setActiveIndex(0)
      setOpen(true)
    }
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setActiveIndex(0)
      setOpen(true)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex(actions.length - 1)
      setOpen(true)
    }
  }

  function handleItemKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index + 1) % actions.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index - 1 + actions.length) % actions.length)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActiveIndex(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActiveIndex(actions.length - 1)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      closeMenu()
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div className="relative inline-block">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={toggleMenu}
        onKeyDown={handleTriggerKeyDown}
        className="flex size-10 items-center justify-center rounded-control text-mut hover:bg-s2"
      >
        <MoreVertical aria-hidden="true" size={18} />
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          className="absolute right-0 z-10 mt-1 w-56 rounded-control border border-ln bg-s1 p-1 shadow-lg"
        >
          {actions.map((action, index) => (
            <button
              key={action.label}
              ref={(el) => {
                itemRefs.current[index] = el
              }}
              type="button"
              role="menuitem"
              disabled={action.disabled}
              title={action.disabled ? action.disabledReason : undefined}
              tabIndex={-1}
              onKeyDown={(event) => handleItemKeyDown(event, index)}
              onClick={() => {
                if (action.disabled) return
                action.onSelect()
                closeMenu()
              }}
              className={cn(
                'flex min-h-10 w-full items-center rounded-control px-3 text-left text-[13px] font-semibold hover:bg-s2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent',
                action.destructive ? 'text-ko' : 'text-ink',
              )}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

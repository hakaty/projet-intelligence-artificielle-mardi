import { History, LogOut, MessageSquare, Plus, ShieldCheck, Video } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: typeof Plus
}

const navItems: NavItem[] = [
  { to: '/analyse', label: 'Nouvelle analyse', icon: Plus },
  { to: '/cameras', label: 'Caméras 511NY', icon: Video },
  { to: '/historique', label: 'Historique', icon: History },
  { to: '/assistant', label: 'Assistant', icon: MessageSquare },
]

// Section Administration : prévue par la maquette (rôle "admin" du jeton),
// masquée tant que l'authentification par rôle n'est pas branchée (F0x suivante).
const adminNavItems: NavItem[] = [
  { to: '/admin/comptes', label: 'Comptes', icon: ShieldCheck },
  { to: '/admin/corpus', label: 'Corpus RAG', icon: ShieldCheck },
  { to: '/admin/supervision', label: 'Supervision', icon: ShieldCheck },
]
const SHOW_ADMIN_SECTION = false

export function Sidebar() {
  return (
    <aside
      aria-label="Navigation"
      role="navigation"
      className="sticky top-0 flex h-screen w-62 shrink-0 flex-col gap-6 border-r border-ln bg-s1 px-3 py-6"
    >
      <a href="/analyse" className="flex items-center gap-3 px-3 text-ink no-underline">
        <span
          aria-hidden="true"
          className="flex size-8 flex-col items-center justify-center gap-[3px] rounded-control bg-ink"
        >
          <span className="h-[3px] w-3.5 rounded-xs bg-lane" />
          <span className="h-[3px] w-3.5 rounded-xs bg-lane opacity-55" />
          <span className="h-[3px] w-3.5 rounded-xs bg-lane opacity-25" />
        </span>
        <span className="text-[17px] font-semibold tracking-tight">Comptage YOLO</span>
      </a>

      <nav className="flex flex-col gap-1">
        <span className="px-3 pb-2 text-[11px] leading-4 font-semibold tracking-[0.08em] text-mut uppercase">
          Analyse
        </span>
        {navItems.map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            end
            className={({ isActive }) =>
              cn(
                'relative flex min-h-11 items-center gap-3 rounded-control px-3 text-[13px] font-semibold text-mut no-underline transition-colors duration-150',
                isActive && 'bg-s2 text-ink',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2.5 bottom-2.5 -left-3 w-1 rounded-r-xs bg-lane"
                  />
                )}
                <item.icon
                  aria-hidden="true"
                  size={18}
                  className={isActive ? 'text-lanek' : undefined}
                />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {SHOW_ADMIN_SECTION && (
        <nav className="flex flex-col gap-1">
          <span className="px-3 pb-2 text-[11px] leading-4 font-semibold tracking-[0.08em] text-mut uppercase">
            Administration
          </span>
          {adminNavItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex min-h-11 items-center gap-3 rounded-control px-3 text-[13px] font-semibold text-mut no-underline transition-colors duration-150',
                  isActive && 'bg-s2 text-ink',
                )
              }
            >
              <item.icon aria-hidden="true" size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}

      <div className="mt-auto flex flex-col gap-3">
        <div className="flex items-center gap-2 px-3 text-xs text-mut">
          <span aria-hidden="true" className="size-2 rounded-full bg-ok" />
          <span>
            <span className="font-mono text-ink">YOLO26n · v3</span> en production
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-card bg-s2 p-3">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lanes text-[13px] font-semibold text-lanek"
          >
            HA
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[13px] font-semibold text-ink">Hajar</span>
            <span className="text-xs text-mut">Analyste trafic</span>
          </span>
          <NavLink
            to="/connexion"
            aria-label="Se déconnecter"
            className="flex size-9 items-center justify-center rounded-control text-mut hover:bg-s1 hover:text-ink"
          >
            <LogOut aria-hidden="true" size={18} />
          </NavLink>
        </div>
      </div>
    </aside>
  )
}

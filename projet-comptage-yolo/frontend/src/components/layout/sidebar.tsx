import { BarChart3, History, LogOut, MessageSquare, Plus, ShieldCheck, Video } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useHealth } from '@/api/health'
import { useHistory } from '@/api/jobs'
import { useAuth } from '@/auth/AuthProvider'
import { Sep } from '@/components/ui/sep'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: typeof Plus
  /** Par défaut : actif seulement sur `to` exactement. Sinon, préfixe (ex. `/analyse/*`). */
  isActive?: (pathname: string) => boolean
}

const startsWith = (prefix: string) => (pathname: string) => pathname === prefix || pathname.startsWith(`${prefix}/`)

// « Résultats » s'insère entre Caméras et Historique (voir Main.png) ; traité à part
// car son lien dépend du dernier job terminé.
const navItemsBeforeResultats: NavItem[] = [
  { to: '/analyse', label: 'Nouvelle analyse', icon: Plus, isActive: startsWith('/analyse') },
  { to: '/cameras', label: 'Caméras en direct', icon: Video },
]
const navItemsAfterResultats: NavItem[] = [
  { to: '/historique', label: 'Historique', icon: History },
  { to: '/assistant', label: 'Assistant', icon: MessageSquare },
]

// Section Administration : affichée seulement si le rôle du jeton est "admin".
const adminNavItems: NavItem[] = [
  { to: '/admin/comptes', label: 'Comptes', icon: ShieldCheck },
  { to: '/admin/corpus', label: 'Corpus RAG', icon: ShieldCheck },
  { to: '/admin/supervision', label: 'Supervision', icon: ShieldCheck },
]

/** 4 raccourcis de la barre de navigation basse (mobile), voir `Mobile.png`. */
export const MOBILE_TAB_ITEMS = [
  { to: '/analyse', label: 'Analyse', icon: Plus, isActive: startsWith('/analyse') },
  { to: '/historique', label: 'Historique', icon: History },
  { to: '/assistant', label: 'Assistant', icon: MessageSquare },
] as const

function initialsOf(email: string): string {
  const name = email.split('@')[0] ?? email
  const parts = name.split(/[._-]/).filter(Boolean)
  const letters = parts.length > 1 ? [parts[0][0], parts[1][0]] : [name[0], name[1] ?? '']
  return letters.join('').toUpperCase()
}

function roleLabelFr(role: 'user' | 'admin'): string {
  return role === 'admin' ? 'Administrateur' : 'Utilisateur'
}

function NavEntry({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const { pathname } = useLocation()
  const isActive = item.isActive ? item.isActive(pathname) : pathname === item.to

  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'relative flex min-h-11 items-center gap-3 rounded-control px-3 text-[13px] font-semibold text-mut no-underline transition-colors duration-150',
        isActive && 'bg-s2 text-ink',
      )}
    >
      {isActive && (
        <span aria-hidden="true" className="absolute top-2.5 bottom-2.5 -left-3 w-1 rounded-r-xs bg-lane" />
      )}
      <item.icon aria-hidden="true" size={18} className={isActive ? 'text-lanek' : undefined} />
      {item.label}
    </Link>
  )
}

/** Contenu de navigation partagé entre la barre latérale fixe (ordinateur) et le tiroir
 * (mobile, voir `MobileNavDrawer`). `onNavigate` ferme le tiroir après un clic. */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { data: history } = useHistory()
  const { data: health } = useHealth()
  const lastCompletedJob = history?.jobs.find((job) => job.status === 'done')

  function handleLogout() {
    logout()
    navigate('/connexion', { replace: true })
  }

  return (
    <>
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
        {navItemsBeforeResultats.map((item) => (
          <NavEntry key={item.label} item={item} onNavigate={onNavigate} />
        ))}

        {lastCompletedJob ? (
          <NavEntry
            item={{
              to: `/resultats/${lastCompletedJob.job_id}`,
              label: 'Résultats',
              icon: BarChart3,
              isActive: startsWith('/resultats'),
            }}
            onNavigate={onNavigate}
          />
        ) : (
          <span
            title="Aucune analyse terminée"
            aria-disabled="true"
            className="flex min-h-11 cursor-not-allowed items-center gap-3 rounded-control px-3 text-[13px] font-semibold text-mut opacity-50"
          >
            <BarChart3 aria-hidden="true" size={18} />
            Résultats
          </span>
        )}

        {navItemsAfterResultats.map((item) => (
          <NavEntry key={item.label} item={item} onNavigate={onNavigate} />
        ))}
      </nav>

      {user?.role === 'admin' && (
        <nav className="flex flex-col gap-1">
          <span className="px-3 pb-2 text-[11px] leading-4 font-semibold tracking-[0.08em] text-mut uppercase">
            Administration
          </span>
          {adminNavItems.map((item) => (
            <NavEntry key={item.label} item={item} onNavigate={onNavigate} />
          ))}
        </nav>
      )}

      <div className="mt-auto flex flex-col gap-3">
        <div className="flex items-center gap-2 px-3 text-xs text-mut">
          <span aria-hidden="true" className="size-2 rounded-full bg-ok" />
          <span>
            <span className="font-mono text-ink">
              YOLO26n
              <Sep />
              {health?.version ?? 'v…'}
            </span>{' '}
            en production
          </span>
        </div>
        {user && (
          <div className="flex items-center gap-3 rounded-card bg-s2 p-3">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lanes text-[13px] font-semibold text-lanek"
            >
              {initialsOf(user.email)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13px] font-semibold text-ink">
                {user.email.split('@')[0]}
              </span>
              <span className="text-xs text-mut">{roleLabelFr(user.role)}</span>
            </span>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Se déconnecter"
              className="flex size-9 items-center justify-center rounded-control text-mut hover:bg-s1 hover:text-ink"
            >
              <LogOut aria-hidden="true" size={18} />
            </button>
          </div>
        )}
      </div>
    </>
  )
}

/** Barre latérale fixe (≥ 768 px) ; masquée sur mobile au profit de l'en-tête + tiroir
 * (`MobileHeader`/`MobileNavDrawer`) et de la barre de navigation basse. */
export function Sidebar() {
  return (
    <aside
      aria-label="Navigation"
      role="navigation"
      className="sticky top-0 hidden h-screen w-62 shrink-0 flex-col gap-6 border-r border-ln bg-s1 px-3 py-6 md:flex"
    >
      <SidebarContent />
    </aside>
  )
}

import { BarChart3, type LucideIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useHistory } from '@/api/jobs'
import { MOBILE_TAB_ITEMS } from './sidebar'
import { cn } from '@/lib/utils'

interface BottomNavItem {
  to: string
  label: string
  icon: LucideIcon
  isActive?: (pathname: string) => boolean
}

/** Barre de navigation basse (< 768 px), voir `Mobile.png` : 4 raccourcis, remplace la
 * barre latérale. « Résultats » pointe vers le dernier job terminé, comme dans la
 * barre latérale fixe. */
export function MobileBottomNav() {
  const { pathname } = useLocation()
  const { data: history } = useHistory()
  const lastCompletedJob = history?.jobs.find((job) => job.status === 'done')

  const items: BottomNavItem[] = [
    MOBILE_TAB_ITEMS[0],
    {
      to: lastCompletedJob ? `/resultats/${lastCompletedJob.job_id}` : '/analyse',
      label: 'Résultats',
      icon: BarChart3,
      isActive: (path: string) => path.startsWith('/resultats'),
    },
    MOBILE_TAB_ITEMS[1],
    MOBILE_TAB_ITEMS[2],
  ]

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-ln bg-s1 px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden"
    >
      {items.map((item) => {
        const isActive = item.isActive ? item.isActive(pathname) : pathname === item.to
        const Icon = item.icon
        return (
          <Link
            key={item.label}
            to={item.to}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex min-h-11 flex-col items-center justify-center gap-1 rounded-control py-1 text-[11px] font-semibold no-underline',
              isActive ? 'text-lanek' : 'text-mut',
            )}
          >
            <span className={cn('flex rounded-full px-4 py-0.5', isActive && 'bg-lanes')}>
              <Icon aria-hidden="true" size={18} />
            </span>
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

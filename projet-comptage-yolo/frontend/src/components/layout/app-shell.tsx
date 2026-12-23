import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from '@/components/layout/sidebar'
import { MockBanner } from '@/components/ui/mock-banner'

export function AppShell() {
  const location = useLocation()

  return (
    <div className="flex min-h-screen bg-s0 text-ink">
      <a href="#contenu" className="skip-link">
        Aller au contenu
      </a>
      <Sidebar />
      <main id="contenu" className="flex min-w-0 flex-1 flex-col gap-6 px-10 pt-8 pb-12">
        <div key={location.pathname} className="page-fade-in flex flex-1 flex-col gap-6">
          <MockBanner />
          <Outlet />
        </div>
      </main>
    </div>
  )
}

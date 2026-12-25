import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav'
import { MobileHeader } from '@/components/layout/mobile-header'
import { MobileNavDrawer } from '@/components/layout/mobile-nav-drawer'
import { Sidebar } from '@/components/layout/sidebar'
import { MockBanner } from '@/components/ui/mock-banner'

export function AppShell() {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="flex min-h-screen flex-col bg-s0 text-ink md:flex-row">
      <a href="#contenu" className="skip-link">
        Aller au contenu
      </a>
      <MobileHeader onOpenMenu={() => setMenuOpen(true)} />
      <MobileNavDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
      <Sidebar />
      <main id="contenu" className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-4 pb-20 md:px-10 md:pt-8 md:pb-12">
        <div key={location.pathname} className="page-fade-in flex flex-1 flex-col gap-6">
          <MockBanner />
          <Outlet />
        </div>
      </main>
      <MobileBottomNav />
    </div>
  )
}

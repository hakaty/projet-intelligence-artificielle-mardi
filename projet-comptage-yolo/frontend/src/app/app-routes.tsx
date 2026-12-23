import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminRoute } from '@/auth/AdminRoute'
import { ProtectedRoute } from '@/auth/ProtectedRoute'
import { AppShell } from '@/components/layout/app-shell'
import { ComingSoonPage } from '@/pages/coming-soon'
import { ConnexionPage } from '@/pages/connexion'
import { InterditPage } from '@/pages/interdit'
import { NotFoundPage } from '@/pages/not-found'
import { comingSoonRoutes } from './routes'

const adminRoutes = comingSoonRoutes.filter((route) => route.path.startsWith('/admin'))
const standardRoutes = comingSoonRoutes.filter((route) => !route.path.startsWith('/admin'))

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/connexion" element={<ConnexionPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<Navigate to="/analyse" replace />} />
          <Route path="/interdit" element={<InterditPage />} />

          {standardRoutes.map((route) => (
            <Route
              key={route.path}
              path={route.path}
              element={<ComingSoonPage breadcrumb={route.breadcrumb} title={route.title} />}
            />
          ))}

          <Route element={<AdminRoute />}>
            {adminRoutes.map((route) => (
              <Route
                key={route.path}
                path={route.path}
                element={<ComingSoonPage breadcrumb={route.breadcrumb} title={route.title} />}
              />
            ))}
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

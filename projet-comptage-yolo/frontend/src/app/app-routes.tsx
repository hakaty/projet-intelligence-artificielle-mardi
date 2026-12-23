import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/app-shell'
import { ComingSoonPage } from '@/pages/coming-soon'
import { ConnexionPage } from '@/pages/connexion'
import { NotFoundPage } from '@/pages/not-found'
import { comingSoonRoutes } from './routes'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/connexion" element={<ConnexionPage />} />

      <Route element={<AppShell />}>
        <Route path="/" element={<Navigate to="/analyse" replace />} />
        {comingSoonRoutes.map((route) => (
          <Route
            key={route.path}
            path={route.path}
            element={<ComingSoonPage breadcrumb={route.breadcrumb} title={route.title} />}
          />
        ))}
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

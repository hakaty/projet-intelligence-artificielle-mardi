import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminRoute } from '@/auth/AdminRoute'
import { ProtectedRoute } from '@/auth/ProtectedRoute'
import { AppShell } from '@/components/layout/app-shell'
import { AnalyseJobPage } from '@/pages/analyse-job'
import { AssistantPage } from '@/pages/assistant'
import { AnalyseReglagesPage } from '@/pages/analyse-reglages'
import { AnalysePage } from '@/pages/analyse'
import { CamerasPage } from '@/pages/cameras'
import { ComingSoonPage } from '@/pages/coming-soon'
import { ConnexionPage } from '@/pages/connexion'
import { HistoriquePage } from '@/pages/historique'
import { InterditPage } from '@/pages/interdit'
import { NotFoundPage } from '@/pages/not-found'
import { ResultatImagePage } from '@/pages/resultat-image'
import { ResultatsPage } from '@/pages/resultats'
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
          <Route path="/analyse" element={<AnalysePage />} />
          <Route path="/cameras" element={<CamerasPage />} />
          <Route path="/analyse/reglages" element={<AnalyseReglagesPage />} />
          <Route path="/analyse/:jobId" element={<AnalyseJobPage />} />
          <Route path="/resultats/:jobId" element={<ResultatsPage />} />
          <Route path="/resultats/image/:id" element={<ResultatImagePage />} />
          <Route path="/historique" element={<HistoriquePage />} />
          <Route path="/assistant" element={<AssistantPage />} />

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

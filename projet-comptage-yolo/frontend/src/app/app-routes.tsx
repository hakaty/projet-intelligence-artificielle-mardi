import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminRoute } from '@/auth/AdminRoute'
import { ProtectedRoute } from '@/auth/ProtectedRoute'
import { AppShell } from '@/components/layout/app-shell'
import { AdminComptesPage } from '@/pages/admin-comptes'
import { AdminCorpusPage } from '@/pages/admin-corpus'
import { AdminSupervisionPage } from '@/pages/admin-supervision'
import { AnalyseJobPage } from '@/pages/analyse-job'
import { AssistantPage } from '@/pages/assistant'
import { AnalyseReglagesPage } from '@/pages/analyse-reglages'
import { AnalysePage } from '@/pages/analyse'
import { CamerasPage } from '@/pages/cameras'
import { ConnexionPage } from '@/pages/connexion'
import { HistoriquePage } from '@/pages/historique'
import { InterditPage } from '@/pages/interdit'
import { NotFoundPage } from '@/pages/not-found'
import { ResultatImagePage } from '@/pages/resultat-image'
import { ResultatsPage } from '@/pages/resultats'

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

          <Route element={<AdminRoute />}>
            <Route path="/admin/comptes" element={<AdminComptesPage />} />
            <Route path="/admin/corpus" element={<AdminCorpusPage />} />
            <Route path="/admin/supervision" element={<AdminSupervisionPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

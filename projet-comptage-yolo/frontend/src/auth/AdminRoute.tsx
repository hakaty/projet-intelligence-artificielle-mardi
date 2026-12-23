import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'

/** Exige le rôle admin ; redirige vers /connexion si anonyme, /interdit si rôle "user". */
export function AdminRoute() {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) {
    return <Navigate to="/connexion" replace />
  }
  if (user.role !== 'admin') {
    return <Navigate to="/interdit" replace state={{ from: location }} />
  }

  return <Outlet />
}

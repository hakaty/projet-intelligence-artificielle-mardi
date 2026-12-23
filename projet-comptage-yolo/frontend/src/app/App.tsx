import { BrowserRouter } from 'react-router-dom'
import { AppRoutes } from './app-routes'
import { NavigateBridge } from './navigate-bridge'
import { AppProviders } from './providers'

export function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <NavigateBridge />
        <AppRoutes />
      </BrowserRouter>
    </AppProviders>
  )
}

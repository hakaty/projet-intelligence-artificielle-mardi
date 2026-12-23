import type { NavigateFunction, NavigateOptions } from 'react-router-dom'

/**
 * Permet au client axios (hors arbre React) de rediriger via react-router.
 * Branché une fois par `NavigateBridge` au montage de `<BrowserRouter>`.
 */
let navigate: NavigateFunction | null = null

export function setNavigate(fn: NavigateFunction | null): void {
  navigate = fn
}

export function navigateTo(path: string, options?: NavigateOptions): void {
  if (navigate) {
    navigate(path, options)
  } else {
    window.location.assign(path)
  }
}

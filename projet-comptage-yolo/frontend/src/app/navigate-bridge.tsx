import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { setNavigate } from '@/lib/navigation'

/** Branche `useNavigate` sur le client axios pour rediriger sur 401 / 403 hors de React. */
export function NavigateBridge() {
  const navigate = useNavigate()

  useEffect(() => {
    setNavigate(navigate)
    return () => setNavigate(null)
  }, [navigate])

  return null
}

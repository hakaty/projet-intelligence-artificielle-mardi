import { Plus, ShieldAlert } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import { buttonVariants } from '@/components/ui/button'
import { withMidDots } from '@/lib/text'

export function InterditPage() {
  const { user } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname

  const roleLabel = user?.role === 'admin' ? 'ADMIN' : 'USER'
  const timestamp = new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())

  return (
    <section
      aria-labelledby="interdit-titre"
      className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-12 text-center"
    >
      <span
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-full"
        style={{
          color: 'var(--ko)',
          backgroundColor: 'color-mix(in srgb, var(--ko) 14%, transparent)',
        }}
      >
        <ShieldAlert size={28} />
      </span>

      <div className="flex max-w-lg flex-col gap-3">
        <span className="text-[13px] text-mut">{withMidDots('Erreur 403 · accès refusé')}</span>
        <h1 id="interdit-titre" className="m-0 text-[32px] leading-10 font-semibold tracking-tight">
          Cette page est réservée aux administrateurs
        </h1>
        <p className="m-0 text-[15px] text-mut">
          Votre compte a le rôle « Utilisateur ». Si vous avez besoin de cet accès, demandez-le à
          l'administrateur de la plateforme.
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <Link to="/analyse" className={buttonVariants({ className: 'no-underline' })}>
          <Plus size={18} aria-hidden="true" />
          Nouvelle analyse
        </Link>
        <Link
          to="/historique"
          className={buttonVariants({ variant: 'secondary', className: 'no-underline' })}
        >
          Retour à l'historique
        </Link>
      </div>

      <span className="font-mono text-xs text-mut">
        {withMidDots(`${from ? `GET ${from}` : 'Accès'} · rôle ${roleLabel} · ${timestamp}`)}
      </span>
    </section>
  )
}

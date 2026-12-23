import { CompassIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ThemeToggle } from '@/components/theme-toggle'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'

export function NotFoundPage() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-6 bg-s0 px-6 py-12 text-ink">
      <div className="absolute top-6 right-6">
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-md">
        <EmptyState
          icon={CompassIcon}
          title="404 · Page introuvable"
          description="Cette page n'existe pas ou a été déplacée."
          action={
            <Link to="/analyse" className={buttonVariants({ className: 'mt-2 no-underline' })}>
              Retour à l'accueil
            </Link>
          }
        />
      </Card>
    </div>
  )
}

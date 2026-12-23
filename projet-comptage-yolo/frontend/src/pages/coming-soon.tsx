import { Hammer } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'

export function ComingSoonPage({ breadcrumb, title }: { breadcrumb: string; title: string }) {
  return (
    <>
      <PageHeader breadcrumb={breadcrumb} title={title} />
      <Card>
        <EmptyState
          icon={Hammer}
          title="Écran à venir"
          description="Le squelette de l'application est en place ; le contenu de cet écran arrive dans une prochaine tâche."
        />
      </Card>
    </>
  )
}

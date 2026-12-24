import {
  Clock,
  Cpu,
  Database,
  GitBranch,
  Layers,
  MessageSquare,
  RefreshCw,
  Server,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { usePurgeMedia, useServiceStatuses } from '@/api/admin'
import { useHealth } from '@/api/health'
import { parseJobExtras } from '@/api/job-extras'
import { useHistory } from '@/api/jobs'
import type { ServiceState } from '@/api/types'
import { SummaryTile } from '@/components/historique/summary-tile'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { computeTodayStats } from '@/lib/supervision'

interface ServiceCard {
  id: string
  name: string
  icon: LucideIcon
  state: ServiceState
  detail: string | null
  checkedAt: string | null
}

const STATE_STYLE: Record<ServiceState, { background: string; color: string; label: string }> = {
  ok: { background: 'var(--oks)', color: 'var(--ok)', label: 'En ligne' },
  degrade: { background: 'var(--runs)', color: 'var(--run)', label: 'Dégradé' },
  ko: { background: 'var(--kos)', color: 'var(--ko)', label: 'Indisponible' },
  inconnu: { background: 'var(--pends)', color: 'var(--pend)', label: 'Inconnu' },
}

const SERVICE_ICON: Record<string, LucideIcon> = {
  sqlite: Database,
  mlflow: GitBranch,
  qdrant: Layers,
  yolo: Cpu,
  rag: MessageSquare,
}

function formatRelative(iso: string | null): string {
  if (!iso) return '—'
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (seconds < 60) return `il y a ${seconds} s`
  return `il y a ${Math.round(seconds / 60)} min`
}

export function AdminSupervisionPage() {
  const { data: health, refetch: refetchHealth, dataUpdatedAt } = useHealth()
  const { data: statuses, refetch: refetchStatuses, isLoading } = useServiceStatuses()
  const { data: history } = useHistory()
  const purgeMutation = usePurgeMedia()
  const [confirmPurge, setConfirmPurge] = useState(false)
  const [purgeResult, setPurgeResult] = useState<number | null>(null)

  const jobs = (history?.jobs ?? []).map((job) => ({ ...job, ...parseJobExtras(job) }))
  const stats = computeTodayStats(jobs)

  const apiCard: ServiceCard = {
    id: 'api',
    name: 'API FastAPI',
    icon: Server,
    state: health ? 'ok' : 'inconnu',
    detail: health ? `/health · v${health.version}` : null,
    checkedAt: health && dataUpdatedAt ? new Date(dataUpdatedAt).toISOString() : null,
  }

  const otherCards: ServiceCard[] = (statuses ?? []).map((service) => ({
    id: service.id,
    name: service.name,
    icon: SERVICE_ICON[service.id] ?? Server,
    state: service.state,
    detail: service.detail,
    checkedAt: service.checked_at,
  }))

  const cards = [apiCard, ...otherCards]
  const allOnline = cards.length > 0 && cards.every((card) => card.state === 'ok')
  const mostRecentCheck = cards
    .map((card) => card.checkedAt)
    .filter((value): value is string => !!value)
    .sort()
    .at(-1)

  function handleRefresh() {
    void refetchHealth()
    void refetchStatuses()
  }

  function handlePurge() {
    purgeMutation.mutate(undefined, {
      onSuccess: (result) => {
        setPurgeResult(result.deleted)
        setConfirmPurge(false)
      },
    })
  }

  if (isLoading) {
    return (
      <>
        <PageHeader breadcrumb="Administration" title="Supervision" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        breadcrumb="Administration / Mise à jour toutes les 30 s"
        title={
          <span className="flex items-center gap-4">
            Supervision
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              style={allOnline ? { background: 'var(--oks)', color: 'var(--ok)' } : { background: 'var(--pends)', color: 'var(--pend)' }}
            >
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              {allOnline ? 'Tous les services en ligne' : 'Certains services ne répondent pas'}
            </span>
          </span>
        }
        actions={
          <>
            <span className="text-[13px] text-mut">
              Dernière vérification {mostRecentCheck ? formatRelative(mostRecentCheck) : '—'}
            </span>
            <Button type="button" variant="secondary" onClick={handleRefresh}>
              <RefreshCw aria-hidden="true" size={16} />
              Actualiser
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon
          const style = STATE_STYLE[card.state]
          return (
            <div key={card.id} className="flex flex-col gap-3 rounded-card border border-ln bg-s1 p-5 shadow-sm">
              <span className="flex items-center gap-2.5 text-[13px] font-semibold text-ink">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-s2">
                  <Icon aria-hidden="true" size={16} />
                </span>
                {card.name}
              </span>
              <span
                className="inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                style={{ background: style.background, color: style.color }}
              >
                <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                {card.state === 'inconnu' ? 'Inconnu' : card.detail ? style.label : style.label}
              </span>
              <span className="text-xs leading-[18px] text-mut">
                {card.detail ?? 'Aucune route disponible pour ce service.'}
              </span>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <SummaryTile icon={Clock} label="Jobs aujourd'hui" value={stats.jobsToday} subtitle="comptages lancés" />
        <SummaryTile icon={Clock} label="Échecs aujourd'hui" value={stats.failuresToday} subtitle="sur les jobs du jour" />
        <SummaryTile
          icon={Clock}
          label="Temps moyen"
          value={stats.avgDurationS !== null ? `${Math.round(stats.avgDurationS)} s` : null}
          subtitle="par analyse terminée"
        />
        <SummaryTile icon={Clock} label="Analyses (historique)" value={jobs.length} subtitle="toutes confondues" />
      </div>

      <section aria-label="Purge des médias" className="flex flex-col gap-3 rounded-card border border-ln bg-s1 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="m-0 text-xl font-semibold text-ink">Purge des médias</h2>
            <p className="m-0 max-w-xl text-[13px] leading-5 text-mut">
              Les fichiers vidéo et image de plus de 24 h sont supprimés automatiquement ; les chiffres de comptage,
              eux, restent dans l'historique. Cette action réelle supprime immédiatement les fichiers éligibles.
            </p>
          </div>
          <Button type="button" variant="secondary" onClick={() => setConfirmPurge(true)} disabled={purgeMutation.isPending}>
            <Trash2 aria-hidden="true" size={16} />
            Purger maintenant
          </Button>
        </div>
        {purgeResult !== null && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-control px-3.5 py-2.5 text-[13px] font-semibold"
            style={{ background: 'var(--oks)', color: 'var(--ok)' }}
          >
            {purgeResult} média{purgeResult > 1 ? 's' : ''} supprimé{purgeResult > 1 ? 's' : ''}.
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmPurge}
        onClose={() => setConfirmPurge(false)}
        onConfirm={handlePurge}
        title="Purger les médias maintenant ?"
        description="Tous les fichiers vidéo et image de plus de 24 h seront supprimés immédiatement. Les chiffres de comptage sont conservés."
        confirmLabel="Purger"
        pending={purgeMutation.isPending}
      />
    </>
  )
}

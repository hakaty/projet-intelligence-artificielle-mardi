import {
  Clock,
  Cpu,
  Gauge,
  MessageSquare,
  RefreshCw,
  Server,
  Trash2,
  Wifi,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { usePurgeMedia, useServiceStatuses } from '@/api/admin'
import { useHealth } from '@/api/health'
import { parseJobExtras } from '@/api/job-extras'
import { useHistory } from '@/api/jobs'
import { MOCK_ERROR_LOGS, MOCK_MODEL_REGISTRY, mocksForced } from '@/api/mock'
import type { ServiceState } from '@/api/types'
import { SummaryTile } from '@/components/historique/summary-tile'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Sep } from '@/components/ui/sep'
import { Skeleton } from '@/components/ui/skeleton'
import { computeJobsPerHour, computeTodayStats } from '@/lib/supervision'
import { withMidDots } from '@/lib/text'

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
  model: Cpu,
  llm: MessageSquare,
  '511ny': Wifi,
  purge: Trash2,
}

type LogLevelFilter = 'all' | 'err' | 'warn'

const LOG_LEVEL_STYLE: Record<string, { background: string; color: string }> = {
  ERROR: { background: 'var(--kos)', color: 'var(--ko)' },
  WARN: { background: 'var(--lanes)', color: 'var(--lanek)' },
  INFO: { background: 'var(--s2)', color: 'var(--mut)' },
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
  const [logLevel, setLogLevel] = useState<LogLevelFilter>('all')

  const jobs = (history?.jobs ?? []).map((job) => ({ ...job, ...parseJobExtras(job) }))
  const stats = computeTodayStats(jobs)
  const hourBuckets = computeJobsPerHour(jobs)
  const totalOk = hourBuckets.reduce((sum, b) => sum + b.ok, 0)
  const totalKo = hourBuckets.reduce((sum, b) => sum + b.ko, 0)
  const failureRate = totalOk + totalKo > 0 ? ((totalKo / (totalOk + totalKo)) * 100).toFixed(1).replace('.', ',') : null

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
    icon: SERVICE_ICON[service.id] ?? Gauge,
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

  // Aucune route ne fournit les journaux : jamais ceux de la maquette hors mode mock.
  const logs = (mocksForced() ? MOCK_ERROR_LOGS : []).filter((log) => {
    if (logLevel === 'all') return true
    return logLevel === 'err' ? log.level === 'ERROR' : log.level !== 'ERROR'
  })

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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => (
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
          <span className="flex flex-wrap items-center gap-4">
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
            <span className="hidden text-[13px] text-mut sm:inline">
              Dernière vérification {mostRecentCheck ? formatRelative(mostRecentCheck) : '—'}
            </span>
            <Button type="button" variant="secondary" onClick={handleRefresh}>
              <RefreshCw aria-hidden="true" size={16} />
              Actualiser
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-5">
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
                {card.state === 'inconnu' ? 'Inconnu' : style.label}
              </span>
              <span className="text-xs leading-[18px] text-mut">
                {card.detail ? withMidDots(card.detail) : 'Aucune route disponible pour ce service.'}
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

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 lg:items-stretch">
        <section aria-label="Jobs par heure" className="flex min-w-0 flex-col gap-4 rounded-card border border-ln bg-s1 p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="m-0 text-xl font-semibold text-ink">Jobs par heure</h2>
            <span className="flex gap-4 text-xs text-mut">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2.5 rounded-xs bg-ok" />
                terminés
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2.5 rounded-xs bg-ko" />
                échecs
              </span>
            </span>
          </div>
          <div style={{ width: '100%', height: 180 }}>
            <ResponsiveContainer>
              <BarChart data={hourBuckets} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--ln)" />
                <XAxis
                  dataKey="hour"
                  tick={{ fontSize: 11, fontFamily: 'var(--font-mono)', fill: 'var(--mut)' }}
                  axisLine={{ stroke: 'var(--ln)' }}
                  tickLine={false}
                />
                <YAxis hide />
                <Tooltip
                  cursor={{ fill: 'var(--s2)' }}
                  contentStyle={{ background: 'var(--s1)', border: '1px solid var(--ln)', borderRadius: 10, fontSize: 13 }}
                />
                <Legend wrapperStyle={{ display: 'none' }} />
                <Bar dataKey="ok" name="Terminés" stackId="jobs" fill="var(--ok)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ko" name="Échecs" stackId="jobs" fill="var(--ko)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <span className="text-[13px] text-mut">
            {!mocksForced() && jobs.every((job) => !job.created_at) ? (
              "L'API ne fournit pas encore la date des jobs."
            ) : (
              <>
                Total : <span className="font-mono text-ink">{totalOk}</span> terminés
                <Sep />
                <span className="font-mono text-ink">{totalKo}</span> échecs{failureRate ? ` (${failureRate} %)` : ''}
              </>
            )}
          </span>
        </section>

        <section
          aria-label="Registre MLflow"
          className="flex min-w-0 flex-col overflow-hidden rounded-card border border-ln bg-s1 shadow-sm"
        >
          <div className="flex items-center justify-between px-6 pt-6 pb-4">
            <h2 className="m-0 text-xl font-semibold text-ink">{withMidDots('Modèles · registre MLflow')}</h2>
            <span className="text-xs text-mut">lecture seule</span>
          </div>
          <div className="w-full max-w-full overflow-x-auto">
            <div className="grid min-w-[480px] grid-cols-[1.2fr_1fr_60px_60px_50px] gap-3 bg-s2 px-6 py-3 text-xs font-semibold text-mut">
              <span>Modèle</span>
              <span>Statut</span>
              <span className="text-right">mAP50</span>
              <span className="text-right">Erreur</span>
              <span className="text-right">FPS</span>
            </div>
            {MOCK_MODEL_REGISTRY.map((model) => (
              <div
                key={model.name}
                className="grid min-h-13 min-w-[480px] grid-cols-[1.2fr_1fr_60px_60px_50px] items-center gap-3 border-t border-ln px-6 text-[13px]"
              >
                <span className="font-mono font-semibold">{model.name}</span>
                <span>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                    style={
                      model.status === 'Production'
                        ? { background: 'var(--oks)', color: 'var(--ok)' }
                        : { background: 'var(--pends)', color: 'var(--pend)' }
                    }
                  >
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                    {model.status}
                  </span>
                </span>
                <span className="text-right font-mono">{mocksForced() ? model.map50.toFixed(3) : '—'}</span>
                <span className="text-right font-mono">{mocksForced() ? model.error : '—'}</span>
                <span className="text-right font-mono">{mocksForced() ? model.fps : '—'}</span>
              </div>
            ))}
          </div>
          <p className="m-0 mt-auto px-6 py-4 text-xs leading-[18px] text-mut">
            Promu par l'ingénieur ML dans MLflow ; l'API charge la version « Production » au démarrage. Évaluation sur
            UA-DETRAC, CPU 4 cœurs. Source :{' '}
            <span className="font-mono">ml/rapport/chapitre_membre1.md</span>.
          </p>
        </section>
      </div>

      <section aria-label="Journaux d'erreurs" className="overflow-hidden rounded-card border border-ln bg-s1 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className="m-0 text-xl font-semibold text-ink">Journaux d'erreurs</h2>
          <div role="tablist" aria-label="Niveau" className="inline-flex gap-1 rounded-full bg-s2 p-1">
            {(['all', 'err', 'warn'] as LogLevelFilter[]).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={logLevel === value}
                onClick={() => setLogLevel(value)}
                className={`min-h-10 rounded-full px-3.5 text-[13px] font-semibold ${
                  logLevel === value ? 'bg-s1 text-ink shadow-sm' : 'bg-transparent text-mut'
                }`}
              >
                {value === 'all' ? 'Tout' : value === 'err' ? 'Erreurs' : 'Avertissements'}
              </button>
            ))}
          </div>
        </div>
        <div className="hidden grid-cols-[100px_90px_minmax(0,1.3fr)_minmax(0,1.7fr)] gap-4 bg-s2 px-5 py-3 text-xs font-semibold text-mut md:grid">
          <span>Heure</span>
          <span>Niveau</span>
          <span>Endpoint</span>
          <span>Message</span>
        </div>
        {logs.map((log, index) => (
          <div
            key={index}
            className="grid grid-cols-1 gap-1.5 border-t border-ln px-5 py-3 text-[13px] md:grid-cols-[100px_90px_minmax(0,1.3fr)_minmax(0,1.7fr)] md:items-center md:gap-4"
          >
            <span className="flex items-center gap-2 font-mono text-mut">
              {log.time}
              <span
                className="inline-flex rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold md:hidden"
                style={LOG_LEVEL_STYLE[log.level]}
              >
                {log.level}
              </span>
            </span>
            <span className="hidden md:block">
              <span
                className="inline-flex rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold"
                style={LOG_LEVEL_STYLE[log.level]}
              >
                {log.level}
              </span>
            </span>
            <span className="truncate font-mono text-xs text-mut md:text-[13px]">{log.endpoint}</span>
            <span>{withMidDots(log.message)}</span>
          </div>
        ))}
        {logs.length === 0 && <p className="m-0 px-5 py-6 text-center text-[13px] text-mut">{mocksForced() ? 'Aucune entrée pour ce niveau.' : "Journaux pas encore fournis par l'API."}</p>}
      </section>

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

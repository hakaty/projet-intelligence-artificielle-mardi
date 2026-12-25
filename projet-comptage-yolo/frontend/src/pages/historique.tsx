import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  Camera,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Image as ImageIcon,
  ListChecks,
  Plus,
  Search,
  Video,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useHistory } from '@/api/jobs'
import { MOCK_HISTORY_COMPLET, mocksForced } from '@/api/mock'
import { parseJobExtras } from '@/api/job-extras'
import type { JobOutWithExtras } from '@/api/types'
import { StatusBadge } from '@/components/historique/status-badge'
import { SummaryTile } from '@/components/historique/summary-tile'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { displayName } from '@/lib/history'
import { buildHistoryCsv } from '@/lib/history-csv'
import {
  computeSummary,
  countByType,
  filterByMonth,
  filterHistory,
  formatMonthLabel,
  monthKeyOf,
  pageCount,
  paginate,
  shiftMonthKey,
  sortByDate,
  type HistoryTypeFilter,
  type SortDirection,
} from '@/lib/history'
import { baseExportName, downloadText } from '@/lib/download'

const TYPE_TABS: { value: HistoryTypeFilter; label: string }[] = [
  { value: 'all', label: 'Tout' },
  { value: 'video', label: 'Vidéos' },
  { value: 'image', label: 'Images' },
  { value: 'camera', label: 'Caméras' },
]

const KIND_ICON: Record<string, typeof Video> = { video: Video, image: ImageIcon, camera: Camera }
const KIND_LABEL: Record<string, string> = { video: 'Vidéo', image: 'Image', camera: 'Caméra' }

function formatDate(iso: string | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  )
}

function formatAvgDuration(seconds: number | null): string | null {
  if (seconds === null) return null
  return `${Math.round(seconds)} s`
}

function resultHref(job: JobOutWithExtras): string {
  return job.kind === 'image' ? `/resultats/image/${job.job_id}` : `/resultats/${job.job_id}`
}

/** Sélecteur de dev (visible seulement si `VITE_USE_MOCKS=true`) : compare les jeux de
 * données et les états chargement/vide sans dépendre du backend. */
function DevModeBanner() {
  if (!mocksForced()) return null
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-control border border-ln bg-s2 px-4 py-2 text-[13px]">
      <span className="font-semibold">Dev :</span>
      <Link to="/historique?mock=complet" className="underline">
        complet
      </Link>
      <Link to="/historique" className="underline">
        actuel
      </Link>
      <Link to="/historique?mock=vide" className="underline">
        vide
      </Link>
      <Link to="/historique?mock=chargement" className="underline">
        chargement
      </Link>
    </div>
  )
}

export function HistoriquePage() {
  const { data, isLoading, isError, refetch } = useHistory()
  const [searchParams, setSearchParams] = useSearchParams()
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')

  // Sélecteur de dev (visible seulement si VITE_USE_MOCKS=true) : « vide » et
  // « chargement » servent uniquement à capturer/tester ces états sans backend réel.
  const mockMode = mocksForced() ? searchParams.get('mock') : null
  const devMock = mockMode === 'complet'
  const forcedEmpty = mockMode === 'vide'
  const forcedLoading = mockMode === 'chargement'
  const query = searchParams.get('q') ?? ''
  const type = (searchParams.get('type') as HistoryTypeFilter | null) ?? 'all'
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1)

  function updateParams(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(next)) {
      if (value === null || value === '') params.delete(key)
      else params.set(key, value)
    }
    setSearchParams(params)
  }

  const jobs: JobOutWithExtras[] = useMemo(() => {
    if (devMock) return MOCK_HISTORY_COMPLET
    if (forcedEmpty) return []
    return (data?.jobs ?? [])
      // Fixture propre au sélecteur de dev de /resultats (F04), pas une vraie entrée
      // d'historique : son résultat porte déjà les extras F04, ce qui fausserait le
      // jeu « actuel » (censé représenter le format sans aucun extra).
      .filter((job) => job.job_id !== 'mock-job-complet-demo')
      .map((job) => ({ ...job, ...parseJobExtras(job) }))
  }, [devMock, forcedEmpty, data])

  const summary = useMemo(() => computeSummary(jobs), [jobs])

  const hasDates = useMemo(() => jobs.some((job) => !!job.created_at), [jobs])
  const monthsPresent = useMemo(() => {
    const keys = jobs.map(monthKeyOf).filter((key): key is string => !!key)
    return Array.from(new Set(keys)).sort()
  }, [jobs])
  const latestMonth = monthsPresent.at(-1) ?? null
  const month = hasDates ? (searchParams.get('mois') ?? latestMonth) : null

  const monthScoped = useMemo(() => filterByMonth(jobs, month), [jobs, month])
  const typeCounts = useMemo(() => countByType(monthScoped), [monthScoped])
  const filtered = useMemo(() => filterHistory(monthScoped, { query, type }), [monthScoped, query, type])
  const sorted = useMemo(() => sortByDate(filtered, sortDirection), [filtered, sortDirection])
  const totalPages = pageCount(sorted.length)
  const currentPage = Math.min(page, totalPages)
  const pageItems = useMemo(() => paginate(sorted, currentPage), [sorted, currentPage])

  function handleExportAll() {
    downloadText(`${baseExportName('historique')}.csv`, buildHistoryCsv(sorted), 'text/csv')
  }

  function handleClearFilters() {
    updateParams({ q: null, type: null, mois: null, page: null })
  }

  if (forcedLoading || (isLoading && !devMock && !forcedEmpty)) {
    return (
      <>
        <DevModeBanner />
        <PageHeader breadcrumb="Analyse / Vos analyses" title="Historique" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <section className="overflow-hidden rounded-card border border-ln bg-s1 shadow-sm">
          <div className="flex items-center gap-3 p-4">
            <Skeleton className="h-11 w-60" />
            <Skeleton className="h-10 w-72" />
          </div>
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="flex items-center gap-3 border-t border-ln px-5 py-3 md:grid md:grid-cols-[120px_1fr_100px_100px_150px_80px]"
            >
              <Skeleton className="hidden h-3 w-20 md:block" />
              <div className="flex flex-1 items-center gap-3 md:flex-none">
                <Skeleton className="size-8 shrink-0 rounded-control" />
                <Skeleton className="h-3 w-full max-w-44" />
              </div>
              <Skeleton className="hidden h-3 w-14 md:block" />
              <Skeleton className="hidden h-3 w-10 md:ml-auto md:block" />
              <Skeleton className="h-6 w-20 shrink-0 rounded-full" />
              <Skeleton className="hidden h-3 w-12 md:block" />
            </div>
          ))}
        </section>
      </>
    )
  }

  if (isError && !devMock && !forcedEmpty) {
    return (
      <>
        <PageHeader breadcrumb="Analyse / Vos analyses" title="Historique" />
        <EmptyState
          icon={AlertTriangle}
          title="Impossible de charger l'historique"
          description="Vérifiez votre connexion puis réessayez."
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              Réessayer
            </Button>
          }
        />
      </>
    )
  }

  if (jobs.length === 0) {
    return (
      <>
        <DevModeBanner />
        <PageHeader breadcrumb="Analyse / Vos analyses" title="Historique" />
        <EmptyState
          icon={Clock}
          title="Pas encore d'analyse"
          description="Chaque comptage terminé apparaîtra ici avec ses chiffres, même après la suppression de la vidéo."
          action={
            <Link
              to="/analyse"
              className="flex min-h-11 items-center gap-2 rounded-control bg-lane px-6 text-[15px] font-semibold text-onlane no-underline shadow-sm"
            >
              <Plus aria-hidden="true" size={18} />
              Lancer une première analyse
            </Link>
          }
        />
      </>
    )
  }

  return (
    <>
      <DevModeBanner />

      <PageHeader
        breadcrumb="Analyse / Vos analyses"
        title="Historique"
        actions={
          <Button variant="secondary" size="sm" onClick={handleExportAll}>
            <Download aria-hidden="true" size={16} />
            Tout exporter (CSV)
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <SummaryTile
          icon={ListChecks}
          label="Analyses"
          value={summary.analysesTotal}
          subtitle={`dont ${summary.analysesDone} terminées`}
        />
        <SummaryTile
          icon={Car}
          label="Véhicules comptés"
          value={summary.vehiclesTotal.toLocaleString('fr-FR')}
          subtitle="toutes analyses confondues"
        />
        <SummaryTile
          icon={Camera}
          label="Extraits 511NY"
          value={summary.cameraExtracts}
          subtitle="caméras de New York"
        />
        <SummaryTile
          icon={Clock}
          label="Temps moyen"
          value={formatAvgDuration(summary.avgDurationS)}
          subtitle="par analyse terminée"
        />
      </div>

      <section aria-label="Liste des analyses" className="overflow-hidden rounded-card border border-ln bg-s1 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <label className="flex min-h-11 max-w-sm flex-1 items-center gap-2.5 rounded-control border border-ls bg-s1 px-3.5 text-mut">
            <Search aria-hidden="true" size={16} />
            <input
              type="search"
              aria-label="Rechercher"
              placeholder="Fichier, caméra, identifiant…"
              value={query}
              onChange={(event) => updateParams({ q: event.target.value || null, page: null })}
              className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-ink outline-none"
            />
          </label>
          <div role="tablist" aria-label="Type" className="inline-flex gap-1 rounded-full bg-s2 p-1">
            {TYPE_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={type === tab.value}
                onClick={() => updateParams({ type: tab.value === 'all' ? null : tab.value, page: null })}
                className={`flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ${
                  type === tab.value ? 'bg-s1 text-ink shadow-sm' : 'bg-transparent text-mut'
                }`}
              >
                {tab.label}
                <span className="font-mono text-[11px] opacity-70">{typeCounts[tab.value]}</span>
              </button>
            ))}
          </div>
          <div
            className="ml-auto flex items-center gap-1 text-[13px] font-semibold"
            title={!hasDates ? "Disponible quand les dates sont fournies par l'API" : undefined}
          >
            <Calendar aria-hidden="true" size={16} className={hasDates ? undefined : 'text-mut'} />
            <button
              type="button"
              aria-label="Mois précédent"
              disabled={!hasDates}
              onClick={() => updateParams({ mois: shiftMonthKey(month as string, -1), page: null })}
              className="flex size-8 items-center justify-center rounded-control disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft aria-hidden="true" size={16} />
            </button>
            <span className={hasDates ? undefined : 'text-mut'}>
              {hasDates && month ? formatMonthLabel(month) : 'Toutes les dates'}
            </span>
            <button
              type="button"
              aria-label="Mois suivant"
              disabled={!hasDates}
              onClick={() => updateParams({ mois: shiftMonthKey(month as string, 1), page: null })}
              className="flex size-8 items-center justify-center rounded-control disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight aria-hidden="true" size={16} />
            </button>
          </div>
        </div>

        {pageItems.length === 0 ? (
          <EmptyState
            title="Aucun résultat pour ces filtres"
            description="Essayez une autre recherche ou un autre type."
            action={
              <Button variant="secondary" onClick={handleClearFilters}>
                Effacer les filtres
              </Button>
            }
          />
        ) : (
          <>
            <div
              className="hidden grid-cols-[120px_1fr_100px_100px_150px_90px] gap-4 bg-s2 px-5 py-3 text-xs font-semibold text-mut md:grid"
            >
              <button
                type="button"
                onClick={() => setSortDirection((d) => (d === 'desc' ? 'asc' : 'desc'))}
                className="flex items-center gap-1 text-left"
              >
                Date
                {sortDirection === 'desc' ? <ArrowDown aria-hidden="true" size={12} /> : <ArrowUp aria-hidden="true" size={12} />}
              </button>
              <span>Média</span>
              <span>Type</span>
              <span className="text-right">Véhicules</span>
              <span>Statut</span>
              <span />
            </div>

            {pageItems.map((job) => {
              const Icon = job.kind ? KIND_ICON[job.kind] : Video
              const failed = job.status === 'failed'
              return (
                <Link
                  key={job.job_id}
                  to={failed ? '/analyse' : resultHref(job)}
                  className="flex flex-col gap-2 border-t border-ln px-5 py-3.5 text-[13px] text-ink no-underline hover:bg-s2 md:grid md:min-h-14 md:grid-cols-[120px_1fr_100px_100px_150px_90px] md:items-center md:gap-4 md:py-0"
                >
                  {/* Carte empilée (< md) */}
                  <span className="flex items-center justify-between gap-3 md:hidden">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-s2 text-mut">
                        <Icon aria-hidden="true" size={16} />
                      </span>
                      <span className="truncate font-semibold">{displayName(job)}</span>
                    </span>
                    <StatusBadge job={job} />
                  </span>
                  <span className="flex items-center justify-between gap-2 text-xs text-mut md:hidden">
                    <span className="font-mono">{formatDate(job.created_at)}</span>
                    <span>{job.kind ? KIND_LABEL[job.kind] : '—'}</span>
                    <span className="font-mono text-[15px] font-semibold text-ink">{job.result ? job.result.total : '—'}</span>
                  </span>
                  <span className="flex items-center justify-end gap-1.5 border-t border-ln pt-2 font-semibold md:hidden">
                    {failed ? 'Réessayer' : 'Ouvrir'}
                    <ArrowRight aria-hidden="true" size={14} />
                  </span>

                  {/* Ligne de tableau (≥ md) */}
                  <span className="hidden font-mono text-mut md:block">{formatDate(job.created_at)}</span>
                  <span className="hidden min-w-0 items-center gap-3 md:flex">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-s2 text-mut">
                      <Icon aria-hidden="true" size={16} />
                    </span>
                    <span className="truncate font-semibold">{displayName(job)}</span>
                  </span>
                  <span className="hidden text-mut md:block">{job.kind ? KIND_LABEL[job.kind] : '—'}</span>
                  <span className="hidden text-right font-mono text-[15px] font-semibold md:block">
                    {job.result ? job.result.total : '—'}
                  </span>
                  <span className="hidden md:block">
                    <StatusBadge job={job} />
                  </span>
                  <span className="hidden items-center justify-end gap-1.5 font-semibold md:flex">
                    {failed ? 'Réessayer' : 'Ouvrir'}
                    <ArrowRight aria-hidden="true" size={14} />
                  </span>
                </Link>
              )
            })}

            <div className="flex items-center justify-between gap-4 border-t border-ln px-5 py-3 text-xs text-mut">
              <span>« Vidéo purgée » : la vidéo est supprimée après 24 h, les chiffres restent.</span>
              {totalPages > 1 && (
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label="Page précédente"
                    disabled={currentPage === 1}
                    onClick={() => updateParams({ page: String(currentPage - 1) })}
                    className="flex size-9 items-center justify-center rounded-control disabled:opacity-40"
                  >
                    ‹
                  </button>
                  {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                    <button
                      key={pageNumber}
                      type="button"
                      aria-current={pageNumber === currentPage ? 'page' : undefined}
                      onClick={() => updateParams({ page: String(pageNumber) })}
                      className={`flex size-9 items-center justify-center rounded-control font-mono font-semibold ${
                        pageNumber === currentPage ? 'bg-lanes text-ink' : 'text-mut'
                      }`}
                    >
                      {pageNumber}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-label="Page suivante"
                    disabled={currentPage === totalPages}
                    onClick={() => updateParams({ page: String(currentPage + 1) })}
                    className="flex size-9 items-center justify-center rounded-control disabled:opacity-40"
                  >
                    ›
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </>
  )
}

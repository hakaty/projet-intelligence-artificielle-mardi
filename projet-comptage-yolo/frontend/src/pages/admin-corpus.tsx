import { AlertTriangle, Check, FileText, RefreshCw, Trash2, UploadCloud } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { useAddRagDocument, useDeleteRagDocument, useRagDocuments, useRagStatus, useReindexAllDocuments } from '@/api/admin'
import { apiErrorMessage } from '@/api/client'
import { mocksForced } from '@/api/mock'
import type { DocumentStatus, RagDocumentOut, RagStatusOut, ReindexStep } from '@/api/types'
import { SummaryTile } from '@/components/historique/summary-tile'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Sep } from '@/components/ui/sep'
import { Skeleton } from '@/components/ui/skeleton'
import { withMidDots } from '@/lib/text'

const REINDEX_STEPS = ['Extraction PyMuPDF', 'Découpage par article', 'Encodage BGE-M3', 'Index Qdrant']
/** Étapes de `corpus_admin.status().step`, dans l'ordre de REINDEX_STEPS. */
const STEP_KEYS: ReindexStep[] = ['extraction', 'chunking', 'encoding', 'indexing']
const REINDEX_DURATION_MS = 2000

interface QualityMetric {
  label: string
  value: number | null
}

/** RAGAS : valeurs de `GET /v1/rag/status` (`quality`) ; `—` si absentes ou route indisponible. */
function qualityMetrics(status: RagStatusOut | undefined): QualityMetric[] {
  const quality = status?.quality
  return [
    { label: 'Recall@5', value: quality?.recall_at_5 ?? null },
    { label: 'MRR', value: quality?.mrr ?? null },
    { label: 'Fidélité', value: quality?.faithfulness ?? null },
    { label: 'Pertinence', value: quality?.relevancy ?? null },
  ]
}

const STATUS_LABEL: Record<DocumentStatus, string> = {
  indexe: 'Indexé',
  en_cours: 'En cours',
  erreur: 'Erreur',
  a_indexer: 'À indexer',
}

const STATUS_STYLE: Record<DocumentStatus, { background: string; color: string }> = {
  indexe: { background: 'var(--oks)', color: 'var(--ok)' },
  en_cours: { background: 'var(--runs)', color: 'var(--run)' },
  erreur: { background: 'var(--kos)', color: 'var(--ko)' },
  a_indexer: { background: 'var(--runs)', color: 'var(--run)' },
}

const MAX_SIZE_MB = 20

function formatDate(iso: string): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return '—'
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso))
}

export function AdminCorpusPage() {
  const { data, isLoading, isError, error, refetch } = useRagDocuments()
  const { data: ragStatus } = useRagStatus()
  const addMutation = useAddRagDocument()
  const deleteMutation = useDeleteRagDocument()
  const reindexMutation = useReindexAllDocuments()
  const [deleteTarget, setDeleteTarget] = useState<RagDocumentOut | null>(null)
  const [rejectedMessage, setRejectedMessage] = useState<string | null>(null)
  const [mockPercent, setMockPercent] = useState(100)

  const docs = data ?? []
  const indexedCount = docs.filter((d) => d.status === 'indexe').length
  const totalPassages = docs.reduce((sum, d) => sum + (d.passages ?? 0), 0)
  // Mocks : avancement simulé d'après les documents. Réel : GET /v1/rag/status.
  const mocked = mocksForced()
  const mockReindexing = mocked && docs.some((d) => d.status === 'en_cours')
  const reindexing = mocked ? mockReindexing : ragStatus?.state === 'running'

  useEffect(() => {
    if (!mockReindexing) {
      setMockPercent(100)
      return
    }
    setMockPercent(0)
    const start = Date.now()
    const id = window.setInterval(() => {
      setMockPercent(Math.min(99, Math.round(((Date.now() - start) / REINDEX_DURATION_MS) * 100)))
    }, 100)
    return () => window.clearInterval(id)
  }, [mockReindexing])

  const realProcessed = ragStatus?.processed ?? 0
  const realTotal = ragStatus?.total ?? 0
  const reindexPercent = mocked ? mockPercent : realTotal > 0 ? Math.min(100, (realProcessed / realTotal) * 100) : 0
  const stepIndex = mocked
    ? Math.min(REINDEX_STEPS.length - 1, Math.floor((mockPercent / 100) * REINDEX_STEPS.length))
    : Math.max(0, STEP_KEYS.indexOf(ragStatus?.step ?? 'extraction'))
  const shownTotal = reindexing && !mocked ? realTotal : totalPassages
  const processedPassages = !reindexing
    ? totalPassages
    : mocked
      ? Math.round((totalPassages * mockPercent) / 100)
      : realProcessed
  const reindexError = reindexing ? null : (ragStatus?.error ?? null)
  const corpusVersion = ragStatus?.corpus_version ?? null
  const threshold = ragStatus?.quality?.abstention_threshold
  const metrics = qualityMetrics(ragStatus)

  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    noClick: true,
    noKeyboard: true,
    multiple: true,
    accept: { 'application/pdf': ['.pdf'], 'text/markdown': ['.md'], 'text/plain': ['.txt'] },
    maxSize: MAX_SIZE_MB * 1024 * 1024,
    onDrop: (accepted, rejected) => {
      if (rejected.length > 0) {
        setRejectedMessage(`Formats acceptés : PDF, Markdown, texte · ${MAX_SIZE_MB} Mo maximum.`)
      } else {
        setRejectedMessage(null)
      }
      accepted.forEach((file) => addMutation.mutate(file))
    },
  })

  function handleDelete() {
    if (!deleteTarget) return
    deleteMutation.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) })
  }

  if (isLoading) {
    return (
      <>
        <PageHeader breadcrumb="Administration / Assistant RAG" title="Corpus réglementaire" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </>
    )
  }

  if (isError && !data) {
    return (
      <>
        <PageHeader breadcrumb="Administration / Assistant RAG" title="Corpus réglementaire" />
        <EmptyState
          icon={AlertTriangle}
          title="Corpus indisponible"
          description={apiErrorMessage(error) ?? 'Impossible de charger les documents.'}
          action={<Button onClick={() => void refetch()}>Réessayer</Button>}
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        breadcrumb="Administration / Assistant RAG"
        title="Corpus réglementaire"
        actions={
          <>
            <Button type="button" variant="secondary" onClick={open}>
              <UploadCloud aria-hidden="true" size={18} />
              Ajouter un document
            </Button>
            <Button
              type="button"
              onClick={() => reindexMutation.mutate()}
              disabled={reindexMutation.isPending || reindexing}
            >
              <RefreshCw aria-hidden="true" size={18} />
              {reindexMutation.isPending || (reindexing && !mocked) ? 'Réindexation…' : "Relancer l'indexation"}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <SummaryTile icon={FileText} label="Documents" value={docs.length} subtitle={`${indexedCount} indexés`} />
        <SummaryTile icon={FileText} label="Passages" value={totalPassages.toLocaleString('fr-FR')} subtitle="un par article" />
        <SummaryTile icon={FileText} label="Version du corpus" value={corpusVersion} subtitle="suivie par DVC" />
        <SummaryTile icon={FileText} label="Format accepté" value={`${MAX_SIZE_MB} Mo`} subtitle="PDF, Markdown, texte" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr] lg:items-stretch">
        <section aria-label="Réindexation" className="flex flex-col gap-4 rounded-card border border-ln bg-s1 p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-3">
              <h2 className="m-0 text-xl font-semibold text-ink">Réindexation</h2>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                style={
                  reindexing
                    ? { background: 'var(--runs)', color: 'var(--run)' }
                    : reindexError
                      ? { background: 'var(--kos)', color: 'var(--ko)' }
                      : { background: 'var(--oks)', color: 'var(--ok)' }
                }
              >
                <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                {reindexing ? 'En cours' : reindexError ? 'Échec' : 'Terminée'}
              </span>
            </span>
            <span className="font-mono text-[13px] text-mut">
              {processedPassages.toLocaleString('fr-FR')} / {shownTotal.toLocaleString('fr-FR')} passages
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-s2">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${reindexing ? reindexPercent : 100}%`,
                background: reindexing
                  ? 'repeating-linear-gradient(-45deg, var(--run) 0 10px, color-mix(in srgb, var(--run) 75%, white) 10px 20px)'
                  : 'var(--ok)',
              }}
            />
          </div>
          {reindexError && (
            <p role="alert" className="m-0 text-[13px] leading-5" style={{ color: 'var(--ko)' }}>
              Dernière réindexation interrompue : {reindexError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {REINDEX_STEPS.map((label, index) => {
              const state = !reindexing ? 'done' : index < stepIndex ? 'done' : index === stepIndex ? 'active' : 'todo'
              return (
                <div
                  key={label}
                  className="flex min-h-11 items-center gap-2 rounded-control px-3 text-[13px] font-semibold"
                  style={
                    state === 'active'
                      ? { background: 'var(--lanes)', color: 'var(--ink)' }
                      : state === 'done'
                        ? { background: 'var(--s2)', color: 'var(--ink)' }
                        : { background: 'var(--s2)', color: 'var(--mut)' }
                  }
                >
                  <span
                    className="flex size-[22px] shrink-0 items-center justify-center rounded-full font-mono text-[11px]"
                    style={
                      state === 'done'
                        ? { background: 'var(--ok)', color: '#fff' }
                        : state === 'active'
                          ? { background: 'var(--lane)', color: 'var(--onlane)' }
                          : { border: '1px solid var(--ls)', boxSizing: 'border-box' }
                    }
                  >
                    {state === 'done' ? <Check aria-hidden="true" size={12} /> : index + 1}
                  </span>
                  {label}
                </div>
              )
            })}
          </div>
          <p className="m-0 text-[13px] leading-5 text-mut">
            L'assistant continue de répondre avec l'ancien index pendant la réindexation. Taille de passage, k et
            modèles sont suivis dans MLflow.
          </p>
        </section>

        <section aria-label="Qualité de l'assistant" className="flex flex-col gap-3 rounded-card border border-ln bg-s1 p-6 shadow-sm">
          <div className="flex flex-col gap-0.5">
            <h2 className="m-0 text-xl font-semibold text-ink">Qualité mesurée</h2>
            <span className="text-xs text-mut">{withMidDots(`RAGAS · 50 questions de référence${corpusVersion ? ` · corpus ${corpusVersion}` : ''}`)}</span>
          </div>
          {metrics.map((metric) => (
            <div key={metric.label} className="grid grid-cols-[100px_1fr_44px] items-center gap-3 text-[13px]">
              <span>{metric.label}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-s2">
                {metric.value !== null && (
                  <span className="block h-full rounded-full bg-ink" style={{ width: `${metric.value * 100}%` }} />
                )}
              </span>
              <span className="text-right font-mono font-semibold">{metric.value !== null ? metric.value.toFixed(2) : '—'}</span>
            </div>
          ))}
          <span className="text-xs text-mut">
            Seuil d'abstention : {threshold != null ? threshold.toLocaleString('fr-FR') : '—'}
            <Sep /> abstentions correctes {mocked ? '9/10' : '—'}
          </span>
        </section>
      </div>

      <section
        {...getRootProps()}
        aria-label="Documents"
        className="overflow-hidden rounded-card border bg-s1 shadow-sm"
        style={isDragActive ? { borderColor: 'var(--lane)', boxShadow: '0 0 0 2px var(--lanes)' } : { borderColor: 'var(--ln)' }}
      >
        <input {...getInputProps()} aria-label="Ajouter un document" />

        {isDragActive && (
          <div className="flex items-center justify-center gap-2 border-b border-ln bg-lanes p-4 text-[13px] font-semibold text-lanek">
            <UploadCloud aria-hidden="true" size={18} />
            Déposez le document ici pour l'ajouter au corpus
          </div>
        )}

        {rejectedMessage && (
          <div role="alert" className="flex items-center gap-2 border-b border-ln px-5 py-3 text-[13px]" style={{ color: 'var(--ko)' }}>
            {withMidDots(rejectedMessage)}
          </div>
        )}

        {(reindexMutation.isError || addMutation.isError) && (
          <div role="alert" className="flex items-center gap-2 border-b border-ln px-5 py-3 text-[13px]" style={{ color: 'var(--ko)' }}>
            {apiErrorMessage(reindexMutation.error) ??
              apiErrorMessage(addMutation.error) ??
              'Action impossible sur le corpus.'}
          </div>
        )}

        {docs.length === 0 ? (
          <EmptyState
            icon={UploadCloud}
            title="Aucun document dans le corpus"
            description="Glissez un fichier PDF, Markdown ou texte ici, ou utilisez « Ajouter un document »."
          />
        ) : (
          <>
            <div
              className="hidden grid-cols-[minmax(0,2.4fr)_100px_120px_140px_48px] gap-4 bg-s2 px-5 py-3 text-xs font-semibold text-mut md:grid"
            >
              <span>Document</span>
              <span className="text-right">Passages</span>
              <span>Ajouté le</span>
              <span>Statut</span>
              <span />
            </div>
            {docs.map((doc) => {
              const kind = doc.title.toLowerCase().endsWith('.md') ? 'MD' : doc.title.toLowerCase().endsWith('.txt') ? 'TXT' : 'PDF'
              const statusBadge = (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                  style={STATUS_STYLE[doc.status]}
                >
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                  {STATUS_LABEL[doc.status]}
                </span>
              )
              return (
                <div
                  key={doc.id}
                  className="grid grid-cols-1 gap-3 border-t border-ln px-5 py-3.5 text-[13px] text-ink hover:bg-s2 md:min-h-15 md:grid-cols-[minmax(0,2.4fr)_100px_120px_140px_48px] md:items-center md:gap-4 md:py-0"
                >
                  <span className="flex min-w-0 items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-8 shrink-0 items-center justify-center rounded-md border border-ln bg-s0 font-mono text-[9px] font-semibold text-ko">
                        {kind}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-semibold">{withMidDots(doc.title)}</span>
                        <span className="truncate text-xs text-mut">{withMidDots(doc.source)}</span>
                      </span>
                    </span>
                    <span className="shrink-0 md:hidden">{statusBadge}</span>
                  </span>
                  <span className="flex items-center justify-between text-xs text-mut md:text-right md:font-mono md:font-semibold md:text-ink">
                    <span className="md:hidden">Passages</span>
                    {doc.passages ?? '—'}
                  </span>
                  <span className="flex items-center justify-between text-xs text-mut md:block md:font-mono">
                    <span className="md:hidden">Ajouté le</span>
                    {formatDate(doc.added_at)}
                  </span>
                  <span className="hidden md:block">{statusBadge}</span>
                  <span className="flex justify-end">
                    <button
                      type="button"
                      aria-label={`Supprimer ${doc.title}`}
                      onClick={() => {
                        deleteMutation.reset()
                        setDeleteTarget(doc)
                      }}
                      className="flex size-10 items-center justify-center rounded-control text-mut hover:bg-s2 hover:text-ko"
                    >
                      <Trash2 aria-hidden="true" size={16} />
                    </button>
                  </span>
                </div>
              )
            })}
            {docs.some((d) => d.status === 'erreur') && (
              <div role="alert" className="flex gap-2.5 border-t border-ln px-5 py-3.5 text-[13px] leading-5" style={{ background: 'var(--kos)' }}>
                <span style={{ color: 'var(--ko)' }} className="font-semibold">
                  Texte illisible :
                </span>
                <span>ce PDF est scanné. Ajoutez une version texte ou passez-le par un OCR avant de réindexer.</span>
              </div>
            )}
          </>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Supprimer ce document ?"
        description={`« ${deleteTarget?.title} » sera retiré du corpus et de l'index de recherche.`}
        confirmLabel="Supprimer"
        destructive
        pending={deleteMutation.isPending}
        errorMessage={
          deleteMutation.isError ? (apiErrorMessage(deleteMutation.error) ?? 'Suppression impossible.') : null
        }
      />
    </>
  )
}

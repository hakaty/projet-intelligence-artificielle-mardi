import { Check, FileText, RefreshCw, Trash2, UploadCloud } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { useAddRagDocument, useDeleteRagDocument, useRagDocuments, useReindexAllDocuments } from '@/api/admin'
import { mocksForced } from '@/api/mock'
import type { DocumentStatus, RagDocumentOut } from '@/api/types'
import { SummaryTile } from '@/components/historique/summary-tile'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Sep } from '@/components/ui/sep'
import { Skeleton } from '@/components/ui/skeleton'
import { withMidDots } from '@/lib/text'

const REINDEX_STEPS = ['Extraction PyMuPDF', 'Découpage par article', 'Encodage BGE-M3', 'Index Qdrant']
const REINDEX_DURATION_MS = 2000

interface QualityMetric {
  label: string
  value: number | null
}

/** RAGAS : `—` tant qu'aucune route ne fournit ces mesures en usage réel (voir
 * `docs/integration-front.md`) ; valeurs de la maquette seulement en mode mock. */
function qualityMetrics(): QualityMetric[] {
  if (!mocksForced()) {
    return [
      { label: 'Recall@5', value: null },
      { label: 'MRR', value: null },
      { label: 'Fidélité', value: null },
      { label: 'Pertinence', value: null },
    ]
  }
  return [
    { label: 'Recall@5', value: 0.86 },
    { label: 'MRR', value: 0.74 },
    { label: 'Fidélité', value: 0.91 },
    { label: 'Pertinence', value: 0.88 },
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
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso))
}

export function AdminCorpusPage() {
  const { data, isLoading } = useRagDocuments()
  const addMutation = useAddRagDocument()
  const deleteMutation = useDeleteRagDocument()
  const reindexMutation = useReindexAllDocuments()
  const [deleteTarget, setDeleteTarget] = useState<RagDocumentOut | null>(null)
  const [rejectedMessage, setRejectedMessage] = useState<string | null>(null)
  const [reindexPercent, setReindexPercent] = useState(100)

  const docs = data ?? []
  const indexedCount = docs.filter((d) => d.status === 'indexe').length
  const totalPassages = docs.reduce((sum, d) => sum + (d.passages ?? 0), 0)
  const reindexing = docs.some((d) => d.status === 'en_cours')

  useEffect(() => {
    if (!reindexing) {
      setReindexPercent(100)
      return
    }
    setReindexPercent(0)
    const start = Date.now()
    const id = window.setInterval(() => {
      setReindexPercent(Math.min(99, Math.round(((Date.now() - start) / REINDEX_DURATION_MS) * 100)))
    }, 100)
    return () => window.clearInterval(id)
  }, [reindexing])

  const stepIndex = Math.min(REINDEX_STEPS.length - 1, Math.floor((reindexPercent / 100) * REINDEX_STEPS.length))
  const processedPassages = reindexing ? Math.round((totalPassages * reindexPercent) / 100) : totalPassages
  const metrics = qualityMetrics()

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
              disabled={reindexMutation.isPending}
            >
              <RefreshCw aria-hidden="true" size={18} />
              {reindexMutation.isPending ? 'Réindexation…' : "Relancer l'indexation"}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <SummaryTile icon={FileText} label="Documents" value={docs.length} subtitle={`${indexedCount} indexés`} />
        <SummaryTile icon={FileText} label="Passages" value={totalPassages.toLocaleString('fr-FR')} subtitle="un par article" />
        <SummaryTile icon={FileText} label="Version du corpus" value="v4" subtitle="suivie par DVC" />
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
                    : { background: 'var(--oks)', color: 'var(--ok)' }
                }
              >
                <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                {reindexing ? 'En cours' : 'Terminée'}
              </span>
            </span>
            <span className="font-mono text-[13px] text-mut">
              {processedPassages.toLocaleString('fr-FR')} / {totalPassages.toLocaleString('fr-FR')} passages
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
            <span className="text-xs text-mut">{withMidDots('RAGAS · 50 questions de référence · corpus v4')}</span>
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
            Seuil d'abstention : {mocksForced() ? '0,35' : '—'}
            <Sep /> abstentions correctes {mocksForced() ? '9/10' : '—'}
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
                      onClick={() => setDeleteTarget(doc)}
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
      />
    </>
  )
}

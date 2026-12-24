import { FileText, RefreshCw, Trash2, UploadCloud } from 'lucide-react'
import { useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { useAddRagDocument, useDeleteRagDocument, useRagDocuments, useReindexAllDocuments } from '@/api/admin'
import type { DocumentStatus, RagDocumentOut } from '@/api/types'
import { SummaryTile } from '@/components/historique/summary-tile'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'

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

  const docs = data ?? []
  const indexedCount = docs.filter((d) => d.status === 'indexe').length
  const totalPassages = docs.reduce((sum, d) => sum + (d.passages ?? 0), 0)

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
            {rejectedMessage}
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
              role="row"
              className="grid grid-cols-[minmax(0,2.4fr)_100px_120px_140px_48px] gap-4 bg-s2 px-5 py-3 text-xs font-semibold text-mut"
            >
              <span>Document</span>
              <span className="text-right">Passages</span>
              <span>Ajouté le</span>
              <span>Statut</span>
              <span />
            </div>
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="grid min-h-15 grid-cols-[minmax(0,2.4fr)_100px_120px_140px_48px] items-center gap-4 border-t border-ln px-5 text-[13px] text-ink hover:bg-s2"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-8 shrink-0 items-center justify-center rounded-md border border-ln bg-s0 font-mono text-[9px] font-semibold text-ko">
                    {doc.title.toLowerCase().endsWith('.md') ? 'MD' : doc.title.toLowerCase().endsWith('.txt') ? 'TXT' : 'PDF'}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold">{doc.title}</span>
                    <span className="truncate text-xs text-mut">{doc.source}</span>
                  </span>
                </span>
                <span className="text-right font-mono font-semibold">{doc.passages ?? '—'}</span>
                <span className="font-mono text-mut">{formatDate(doc.added_at)}</span>
                <span>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                    style={STATUS_STYLE[doc.status]}
                  >
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                    {STATUS_LABEL[doc.status]}
                  </span>
                </span>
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
            ))}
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

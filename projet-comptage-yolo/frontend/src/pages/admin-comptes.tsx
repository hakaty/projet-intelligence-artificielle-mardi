import { CheckCircle2, Plus, Search, ShieldCheck, UserX, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAdminUsers, useCreateAdminUser, useDeleteAdminUser, useResetAdminPassword, useUpdateAdminUser } from '@/api/admin'
import type { Role, UserOutWithExtras } from '@/api/types'
import { apiErrorMessage } from '@/api/client'
import { useAuth } from '@/auth/AuthProvider'
import { ResetPasswordResultDialog } from '@/components/admin/reset-password-dialog'
import { RowActionMenu, type MenuAction } from '@/components/admin/row-action-menu'
import { UserFormDialog, type UserFormValues } from '@/components/admin/user-form-dialog'
import { SummaryTile } from '@/components/historique/summary-tile'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Sep } from '@/components/ui/sep'
import { Skeleton } from '@/components/ui/skeleton'
import { checkProtection } from '@/lib/admin-protections'
import { pageCount, paginate } from '@/lib/history'

const PAGE_SIZE = 10

type RoleFilter = 'all' | Role
type StatusFilter = 'all' | 'active' | 'inactive'

type FormState = { mode: 'create' } | { mode: 'edit'; user: UserOutWithExtras } | null
type ConfirmAction = 'delete' | 'deactivate' | 'reactivate'
type ConfirmState = { action: ConfirmAction; user: UserOutWithExtras } | null

function initialsOf(user: UserOutWithExtras): string {
  if (user.name) {
    const parts = user.name.trim().split(/\s+/)
    return (parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2)).toUpperCase()
  }
  return user.email.slice(0, 2).toUpperCase()
}

function formatDate(iso: string | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  )
}

export function AdminComptesPage() {
  const { user: currentUser } = useAuth()
  const { data, isLoading, isError, error, refetch } = useAdminUsers()
  const createMutation = useCreateAdminUser()
  const updateMutation = useUpdateAdminUser()
  const deleteMutation = useDeleteAdminUser()
  const resetMutation = useResetAdminPassword()

  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [page, setPage] = useState(1)
  const [formState, setFormState] = useState<FormState>(null)
  const [confirmState, setConfirmState] = useState<ConfirmState>(null)
  const [resetResult, setResetResult] = useState<{ email: string; password: string } | null>(null)

  const users = useMemo(() => data ?? [], [data])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false
      if (statusFilter === 'active' && u.active === false) return false
      if (statusFilter === 'inactive' && u.active !== false) return false
      if (q && !(u.email.toLowerCase().includes(q) || u.name?.toLowerCase().includes(q))) return false
      return true
    })
  }, [users, query, roleFilter, statusFilter])

  const totalPages = pageCount(filtered.length, PAGE_SIZE)
  const currentPage = Math.min(page, totalPages)
  const pageItems = useMemo(() => paginate(filtered, currentPage, PAGE_SIZE), [filtered, currentPage])

  const activeCount = users.filter((u) => u.active !== false).length
  const inactiveCount = users.filter((u) => u.active === false).length
  const adminCount = users.filter((u) => u.role === 'admin').length
  const knowsStatus = users.some((u) => u.active !== undefined)

  // Une erreur (ex. 409) ne doit pas réapparaître dans la fenêtre suivante.
  function resetErrors() {
    createMutation.reset()
    updateMutation.reset()
    deleteMutation.reset()
  }

  function openForm(state: FormState) {
    resetErrors()
    setFormState(state)
  }

  function openConfirm(state: ConfirmState) {
    resetErrors()
    setConfirmState(state)
  }

  function handleCreate(values: UserFormValues) {
    createMutation.mutate(
      { name: values.name || undefined, email: values.email, role: values.role, password: values.password ?? '' },
      { onSuccess: () => setFormState(null) },
    )
  }

  function handleEditSubmit(values: UserFormValues) {
    if (formState?.mode !== 'edit') return
    updateMutation.mutate(
      { id: formState.user.id, patch: { name: values.name || undefined, email: values.email, role: values.role } },
      { onSuccess: () => setFormState(null) },
    )
  }

  function handleConfirm() {
    if (!confirmState) return
    const { action, user } = confirmState
    if (action === 'delete') {
      deleteMutation.mutate(user.id, { onSuccess: () => setConfirmState(null) })
    } else {
      updateMutation.mutate(
        { id: user.id, patch: { active: action === 'reactivate' } },
        { onSuccess: () => setConfirmState(null) },
      )
    }
  }

  function handleReset(user: UserOutWithExtras) {
    resetMutation.mutate(user.id, {
      onSuccess: (result) => setResetResult({ email: user.email, password: result.password }),
    })
  }

  function actionsFor(user: UserOutWithExtras): MenuAction[] {
    const deleteProtection = checkProtection('delete', user, users, currentUser?.id)
    const deactivateProtection = checkProtection('deactivate', user, users, currentUser?.id)
    const isActive = user.active !== false

    return [
      { label: 'Modifier', onSelect: () => openForm({ mode: 'edit', user }) },
      { label: 'Réinitialiser le mot de passe', onSelect: () => handleReset(user) },
      isActive
        ? {
            label: 'Désactiver',
            onSelect: () => openConfirm({ action: 'deactivate', user }),
            disabled: deactivateProtection.blocked,
            disabledReason: deactivateProtection.reason,
          }
        : { label: 'Activer', onSelect: () => openConfirm({ action: 'reactivate', user }) },
      {
        label: 'Supprimer',
        onSelect: () => openConfirm({ action: 'delete', user }),
        destructive: true,
        disabled: deleteProtection.blocked,
        disabledReason: deleteProtection.reason,
      },
    ]
  }

  function handleClearFilters() {
    setQuery('')
    setRoleFilter('all')
    setStatusFilter('all')
    setPage(1)
  }

  const editingProtection =
    formState?.mode === 'edit' && formState.user.role === 'admin'
      ? checkProtection('demote', formState.user, users, currentUser?.id)
      : null

  if (isLoading) {
    return (
      <>
        <PageHeader breadcrumb="Administration" title="Comptes" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </>
    )
  }

  if (isError && !data) {
    return (
      <>
        <PageHeader breadcrumb="Administration" title="Comptes" />
        <EmptyState
          title="Comptes indisponibles"
          description={apiErrorMessage(error) ?? 'Impossible de charger les comptes.'}
          action={<Button onClick={() => void refetch()}>Réessayer</Button>}
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        breadcrumb="Administration"
        title="Comptes"
        actions={
          <Button onClick={() => openForm({ mode: 'create' })}>
            <Plus aria-hidden="true" size={18} />
            Créer un compte
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <SummaryTile icon={CheckCircle2} label="Comptes actifs" value={activeCount} subtitle={`sur ${users.length} comptes`} />
        <SummaryTile icon={ShieldCheck} label="Administrateurs" value={adminCount} subtitle="droits complets" />
        <SummaryTile icon={UserX} label="Désactivés" value={knowsStatus ? inactiveCount : null} subtitle="historique conservé" />
        <SummaryTile icon={Zap} label="Analyses (total)" value={users.reduce((sum, u) => sum + (u.analyses_count ?? 0), 0)} subtitle="tous comptes" />
      </div>

      {resetMutation.isError && (
        <p
          role="alert"
          className="m-0 rounded-control px-3.5 py-3 text-[13px] leading-5"
          style={{ background: 'var(--kos)', color: 'var(--ko)' }}
        >
          {apiErrorMessage(resetMutation.error) ?? 'Impossible de réinitialiser le mot de passe.'}
        </p>
      )}

      <section aria-label="Liste des comptes" className="overflow-hidden rounded-card border border-ln bg-s1 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <label className="flex min-h-11 max-w-sm flex-1 items-center gap-2.5 rounded-control border border-ls bg-s1 px-3.5 text-mut">
            <Search aria-hidden="true" size={16} />
            <input
              type="search"
              aria-label="Rechercher un compte"
              placeholder="Nom, e-mail…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-ink outline-none"
            />
          </label>
          <div role="tablist" aria-label="Rôle" className="inline-flex gap-1 rounded-full bg-s2 p-1">
            {(['all', 'user', 'admin'] as RoleFilter[]).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={roleFilter === value}
                onClick={() => {
                  setRoleFilter(value)
                  setPage(1)
                }}
                className={`min-h-10 rounded-full px-3.5 text-[13px] font-semibold ${
                  roleFilter === value ? 'bg-s1 text-ink shadow-sm' : 'bg-transparent text-mut'
                }`}
              >
                {value === 'all' ? 'Tous les rôles' : value === 'admin' ? 'Administrateurs' : 'Utilisateurs'}
              </button>
            ))}
          </div>
          <div role="tablist" aria-label="Statut" className="inline-flex gap-1 rounded-full bg-s2 p-1">
            {(['all', 'active', 'inactive'] as StatusFilter[]).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={statusFilter === value}
                onClick={() => {
                  setStatusFilter(value)
                  setPage(1)
                }}
                className={`min-h-10 rounded-full px-3.5 text-[13px] font-semibold ${
                  statusFilter === value ? 'bg-s1 text-ink shadow-sm' : 'bg-transparent text-mut'
                }`}
              >
                {value === 'all' ? 'Tous les statuts' : value === 'active' ? 'Actifs' : 'Inactifs'}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Aucun compte ne correspond à ces filtres"
            description="Essayez une autre recherche ou effacez les filtres."
            action={
              <Button variant="secondary" onClick={handleClearFilters}>
                Effacer les filtres
              </Button>
            }
          />
        ) : (
          <>
            <div
              className="hidden grid-cols-[minmax(0,2.2fr)_130px_120px_150px_90px_56px] gap-4 bg-s2 px-5 py-3 text-xs font-semibold text-mut md:grid"
            >
              <span>Compte</span>
              <span>Rôle</span>
              <span>Statut</span>
              <span>Dernière connexion</span>
              <span className="text-right">Analyses</span>
              <span />
            </div>

            {pageItems.map((user) => {
              const inactive = user.active === false
              const roleBadge = (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                  style={
                    user.role === 'admin'
                      ? { background: 'var(--lanes)', color: 'var(--lanek)' }
                      : { background: 'var(--s2)', color: 'var(--mut)' }
                  }
                >
                  {user.role === 'admin' ? 'Administrateur' : 'Utilisateur'}
                </span>
              )
              const statusBadge =
                user.active === undefined ? (
                  <span className="text-mut">—</span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                    style={
                      inactive
                        ? { background: 'var(--pends)', color: 'var(--pend)' }
                        : { background: 'var(--oks)', color: 'var(--ok)' }
                    }
                  >
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                    {inactive ? 'Inactif' : 'Actif'}
                  </span>
                )
              return (
                <div
                  key={user.id}
                  className='relative grid grid-cols-1 gap-3 border-t border-ln px-5 py-3.5 text-[13px] text-ink hover:bg-s2 has-[[aria-expanded="true"]]:z-20 md:grid-cols-[minmax(0,2.2fr)_130px_120px_150px_90px_56px] md:items-center md:gap-4 md:py-0'
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lanes text-[13px] font-semibold text-lanek">
                      {initialsOf(user)}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold">{user.name ?? user.email}</span>
                      {user.name && <span className="truncate text-xs text-mut">{user.email}</span>}
                    </span>
                  </span>
                  <span className="flex items-center justify-between md:block">
                    <span className="text-xs text-mut md:hidden">Rôle</span>
                    {roleBadge}
                  </span>
                  <span className="flex items-center justify-between md:block">
                    <span className="text-xs text-mut md:hidden">Statut</span>
                    {statusBadge}
                  </span>
                  <span className="flex items-center justify-between text-xs text-mut md:block md:font-mono">
                    <span className="md:hidden">Dernière connexion</span>
                    {formatDate(user.last_login_at)}
                  </span>
                  <span className="flex items-center justify-between text-xs text-mut md:block md:text-right md:font-mono md:font-semibold md:text-ink">
                    <span className="md:hidden">Analyses</span>
                    {user.analyses_count ?? '—'}
                  </span>
                  <span className="flex justify-end">
                    <RowActionMenu actions={actionsFor(user)} label={`Actions pour ${user.email}`} />
                  </span>
                </div>
              )
            })}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-ln px-5 py-3 text-xs text-mut">
              <span>
                {pageItems.length} compte{pageItems.length > 1 ? 's' : ''} sur {filtered.length}
                <Sep /> un compte désactivé garde son historique
              </span>
              {totalPages > 1 && (
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label="Page précédente"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                    className="flex size-9 items-center justify-center rounded-control disabled:opacity-40"
                  >
                    ‹
                  </button>
                  {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                    <button
                      key={pageNumber}
                      type="button"
                      aria-current={pageNumber === currentPage ? 'page' : undefined}
                      onClick={() => setPage(pageNumber)}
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
                    onClick={() => setPage(currentPage + 1)}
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

      <UserFormDialog
        open={formState !== null}
        onClose={() => setFormState(null)}
        onSubmit={formState?.mode === 'create' ? handleCreate : handleEditSubmit}
        user={formState?.mode === 'edit' ? formState.user : undefined}
        pending={createMutation.isPending || updateMutation.isPending}
        lockedRole={editingProtection?.blocked ? 'user' : undefined}
        lockedRoleReason={editingProtection?.reason}
        errorMessage={apiErrorMessage(createMutation.error) ?? apiErrorMessage(updateMutation.error)}
      />

      <ConfirmDialog
        open={confirmState !== null}
        onClose={() => setConfirmState(null)}
        onConfirm={handleConfirm}
        title={
          confirmState?.action === 'delete'
            ? 'Supprimer ce compte ?'
            : confirmState?.action === 'deactivate'
              ? 'Désactiver ce compte ?'
              : 'Réactiver ce compte ?'
        }
        description={
          confirmState?.action === 'delete'
            ? `Le compte ${confirmState.user.email} sera supprimé. Cette action est irréversible.`
            : confirmState?.action === 'deactivate'
              ? `${confirmState.user.email} ne pourra plus se connecter. Son historique est conservé.`
              : `${confirmState?.user.email} pourra à nouveau se connecter.`
        }
        confirmLabel={confirmState?.action === 'delete' ? 'Supprimer' : confirmState?.action === 'deactivate' ? 'Désactiver' : 'Réactiver'}
        destructive={confirmState?.action === 'delete'}
        pending={deleteMutation.isPending || updateMutation.isPending}
        errorMessage={apiErrorMessage(deleteMutation.error) ?? apiErrorMessage(updateMutation.error)}
      />

      {resetResult && (
        <ResetPasswordResultDialog
          open
          onClose={() => setResetResult(null)}
          email={resetResult.email}
          password={resetResult.password}
        />
      )}
    </>
  )
}

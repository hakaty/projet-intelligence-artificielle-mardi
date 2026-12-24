import { CheckCircle2, Plus, Search, ShieldCheck, UserX, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAdminUsers, useCreateAdminUser, useDeleteAdminUser, useResetAdminPassword, useUpdateAdminUser } from '@/api/admin'
import type { Role, UserOutWithExtras } from '@/api/types'
import { useAuth } from '@/auth/AuthProvider'
import { ResetPasswordResultDialog } from '@/components/admin/reset-password-dialog'
import { RowActionMenu, type MenuAction } from '@/components/admin/row-action-menu'
import { UserFormDialog, type UserFormValues } from '@/components/admin/user-form-dialog'
import { SummaryTile } from '@/components/historique/summary-tile'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { checkProtection } from '@/lib/admin-protections'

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
  const { data, isLoading } = useAdminUsers()
  const createMutation = useCreateAdminUser()
  const updateMutation = useUpdateAdminUser()
  const deleteMutation = useDeleteAdminUser()
  const resetMutation = useResetAdminPassword()

  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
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

  const activeCount = users.filter((u) => u.active !== false).length
  const inactiveCount = users.filter((u) => u.active === false).length
  const adminCount = users.filter((u) => u.role === 'admin').length
  const knowsStatus = users.some((u) => u.active !== undefined)

  function handleCreate(values: UserFormValues) {
    createMutation.mutate(
      { email: values.email, role: values.role, password: values.password ?? '' },
      { onSuccess: () => setFormState(null) },
    )
  }

  function handleEditSubmit(values: UserFormValues) {
    if (formState?.mode !== 'edit') return
    updateMutation.mutate(
      { id: formState.user.id, patch: { email: values.email, role: values.role } },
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
      { label: 'Modifier', onSelect: () => setFormState({ mode: 'edit', user }) },
      { label: 'Réinitialiser le mot de passe', onSelect: () => handleReset(user) },
      isActive
        ? {
            label: 'Désactiver',
            onSelect: () => setConfirmState({ action: 'deactivate', user }),
            disabled: deactivateProtection.blocked,
            disabledReason: deactivateProtection.reason,
          }
        : { label: 'Activer', onSelect: () => setConfirmState({ action: 'reactivate', user }) },
      {
        label: 'Supprimer',
        onSelect: () => setConfirmState({ action: 'delete', user }),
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

  return (
    <>
      <PageHeader
        breadcrumb="Administration"
        title="Comptes"
        actions={
          <Button onClick={() => setFormState({ mode: 'create' })}>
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

      <section aria-label="Liste des comptes" className="overflow-hidden rounded-card border border-ln bg-s1 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <label className="flex min-h-11 max-w-sm flex-1 items-center gap-2.5 rounded-control border border-ls bg-s1 px-3.5 text-mut">
            <Search aria-hidden="true" size={16} />
            <input
              type="search"
              aria-label="Rechercher un compte"
              placeholder="Nom, e-mail…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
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
                onClick={() => setRoleFilter(value)}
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
                onClick={() => setStatusFilter(value)}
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
              role="row"
              className="grid grid-cols-[minmax(0,2.2fr)_130px_120px_150px_90px_56px] gap-4 bg-s2 px-5 py-3 text-xs font-semibold text-mut"
            >
              <span>Compte</span>
              <span>Rôle</span>
              <span>Statut</span>
              <span>Dernière connexion</span>
              <span className="text-right">Analyses</span>
              <span />
            </div>

            {filtered.map((user) => {
              const inactive = user.active === false
              return (
                <div
                  key={user.id}
                  className={`relative grid min-h-16 grid-cols-[minmax(0,2.2fr)_130px_120px_150px_90px_56px] items-center gap-4 border-t border-ln px-5 text-[13px] text-ink hover:bg-s2 has-[[aria-expanded="true"]]:z-20 ${inactive ? 'opacity-60' : ''}`}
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
                  <span>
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
                  </span>
                  <span>
                    {user.active === undefined ? (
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
                    )}
                  </span>
                  <span className="font-mono text-mut">{formatDate(user.last_login_at)}</span>
                  <span className="text-right font-mono font-semibold">{user.analyses_count ?? '—'}</span>
                  <span className="flex justify-end">
                    <RowActionMenu actions={actionsFor(user)} label={`Actions pour ${user.email}`} />
                  </span>
                </div>
              )
            })}
            <div className="flex items-center justify-between gap-4 border-t border-ln px-5 py-3 text-xs text-mut">
              <span>
                {filtered.length} compte{filtered.length > 1 ? 's' : ''} sur {users.length} · un compte désactivé garde
                son historique
              </span>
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

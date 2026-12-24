import type { UserOutWithExtras } from '@/api/types'

export type AdminAction = 'delete' | 'deactivate' | 'demote'

export interface ProtectionResult {
  blocked: boolean
  reason?: string
}

function isOwnAccount(target: UserOutWithExtras, currentUserId: number | undefined): boolean {
  return currentUserId !== undefined && target.id === currentUserId
}

function isLastAdmin(target: UserOutWithExtras, allUsers: UserOutWithExtras[]): boolean {
  if (target.role !== 'admin') return false
  return allUsers.filter((u) => u.role === 'admin').length <= 1
}

const OWN_ACCOUNT_MESSAGE: Record<AdminAction, string> = {
  delete: 'Vous ne pouvez pas supprimer votre propre compte.',
  deactivate: 'Vous ne pouvez pas désactiver votre propre compte.',
  demote: 'Vous ne pouvez pas changer votre propre rôle.',
}

const LAST_ADMIN_MESSAGE: Record<AdminAction, string> = {
  delete: 'Impossible de supprimer le dernier administrateur.',
  deactivate: 'Impossible de désactiver le dernier administrateur.',
  demote: 'Impossible de rétrograder le dernier administrateur.',
}

/**
 * Protections côté front (à dupliquer côté serveur quand Malak livrera les routes,
 * voir `docs/integration-front.md`) : on ne touche jamais à son propre compte, et le
 * dernier administrateur ne peut être ni supprimé, ni désactivé, ni rétrogradé.
 */
export function checkProtection(
  action: AdminAction,
  target: UserOutWithExtras,
  allUsers: UserOutWithExtras[],
  currentUserId: number | undefined,
): ProtectionResult {
  if (isOwnAccount(target, currentUserId)) {
    return { blocked: true, reason: OWN_ACCOUNT_MESSAGE[action] }
  }
  if (isLastAdmin(target, allUsers)) {
    return { blocked: true, reason: LAST_ADMIN_MESSAGE[action] }
  }
  return { blocked: false }
}

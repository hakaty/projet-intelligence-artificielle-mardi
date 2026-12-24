import { Dialog } from './dialog'
import { Button } from './button'

/** Confirmation dans l'application (jamais `window.confirm`) : utilisée pour toute
 * action destructive ou à effet réel (suppression, désactivation, purge, réindexation). */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmer',
  destructive = false,
  pending = false,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  confirmLabel?: string
  destructive?: boolean
  pending?: boolean
}) {
  return (
    <Dialog open={open} onClose={onClose} labelledBy="confirm-dialog-title">
      <h2 id="confirm-dialog-title" className="m-0 text-xl font-semibold text-ink">
        {title}
      </h2>
      <p className="m-0 text-[13px] leading-5 text-mut">{description}</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button
          type="button"
          variant={destructive ? 'danger' : 'secondary'}
          onClick={onConfirm}
          disabled={pending}
        >
          {pending ? 'En cours…' : confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}

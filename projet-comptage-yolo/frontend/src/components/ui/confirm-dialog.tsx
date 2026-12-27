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
  errorMessage,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  confirmLabel?: string
  destructive?: boolean
  pending?: boolean
  /** Message d'erreur de l'API (ex. 409 « dernier administrateur ») affiché dans la fenêtre. */
  errorMessage?: string | null
}) {
  return (
    <Dialog open={open} onClose={onClose} labelledBy="confirm-dialog-title">
      <h2 id="confirm-dialog-title" className="m-0 text-xl font-semibold text-ink">
        {title}
      </h2>
      <p className="m-0 text-[13px] leading-5 text-mut">{description}</p>
      {errorMessage && (
        <p
          role="alert"
          className="m-0 rounded-control px-3.5 py-3 text-[13px] leading-5"
          style={{ background: 'var(--kos)', color: 'var(--ko)' }}
        >
          {errorMessage}
        </p>
      )}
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

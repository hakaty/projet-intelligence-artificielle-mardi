import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'

/** Le mot de passe temporaire n'est affiché qu'ici, une seule fois : jamais dans la
 * console, jamais conservé après fermeture de cette fenêtre. */
export function ResetPasswordResultDialog({
  open,
  onClose,
  email,
  password,
}: {
  open: boolean
  onClose: () => void
  email: string
  password: string
}) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await navigator.clipboard?.writeText(password)
    setCopied(true)
  }

  return (
    <Dialog open={open} onClose={onClose} labelledBy="reset-dialog-title">
      <h2 id="reset-dialog-title" className="m-0 text-xl font-semibold text-ink">
        Mot de passe réinitialisé
      </h2>
      <p className="m-0 text-[13px] leading-5 text-mut">
        Communiquez ce mot de passe temporaire à <span className="font-semibold text-ink">{email}</span>. Il ne sera
        plus affiché après la fermeture de cette fenêtre.
      </p>
      <div className="flex items-center gap-2 rounded-control border border-ln bg-s2 px-3.5 py-3">
        <span className="flex-1 font-mono text-[15px] select-all">{password}</span>
        <Button type="button" variant="secondary" size="sm" onClick={handleCopy}>
          {copied ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
          {copied ? 'Copié' : 'Copier'}
        </Button>
      </div>
      <div className="flex justify-end">
        <Button type="button" onClick={onClose}>
          Fermer
        </Button>
      </div>
    </Dialog>
  )
}

import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, RefreshCw, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { generatePassword } from '@/lib/password'
import type { Role, UserOutWithExtras } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'

const createSchema = z.object({
  name: z.string().optional(),
  email: z.string().email('Adresse e-mail invalide'),
  role: z.enum(['user', 'admin']),
  password: z.string().min(8, 'Au moins 8 caractères'),
})

const editSchema = z.object({
  name: z.string().optional(),
  email: z.string().email('Adresse e-mail invalide'),
  role: z.enum(['user', 'admin']),
})

export type UserFormValues = { name?: string; email: string; role: Role; password?: string }

const ROLE_OPTIONS: { value: Role; label: string; help: string }[] = [
  { value: 'user', label: 'Utilisateur', help: 'Analyse, historique, assistant' },
  { value: 'admin', label: 'Administrateur', help: 'Gère comptes, corpus, supervision' },
]

export function UserFormDialog({
  open,
  onClose,
  onSubmit,
  user,
  pending,
  lockedRole,
  lockedRoleReason,
  errorMessage,
}: {
  open: boolean
  onClose: () => void
  onSubmit: (values: UserFormValues) => void
  /** Présent = modification ; absent = création. */
  user?: UserOutWithExtras
  pending?: boolean
  /** Rôle vers lequel il est interdit de basculer (protection propre compte / dernier admin). */
  lockedRole?: Role
  lockedRoleReason?: string
  /** Message d'erreur de l'API (ex. 409) affiché dans la fenêtre. */
  errorMessage?: string | null
}) {
  const isEdit = !!user
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<UserFormValues>({
    resolver: zodResolver(isEdit ? editSchema : createSchema),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '', role: user?.role ?? 'user', password: '' },
  })

  useEffect(() => {
    if (open) {
      reset({ name: user?.name ?? '', email: user?.email ?? '', role: user?.role ?? 'user', password: '' })
      setShowPassword(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- réinitialise seulement à l'ouverture
  }, [open, user])

  const role = watch('role')

  const submit = handleSubmit((values) => onSubmit(values))

  return (
    <Dialog open={open} onClose={onClose} labelledBy="user-dialog-title">
      <div className="flex items-center justify-between">
        <h2 id="user-dialog-title" className="m-0 text-xl font-semibold text-ink">
          {isEdit ? 'Modifier le compte' : 'Créer un compte'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="flex size-10 items-center justify-center rounded-control text-mut hover:bg-s2"
        >
          <X aria-hidden="true" size={18} />
        </button>
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <label className="flex flex-col gap-2" title="Pas encore géré par l'API">
          <span className="text-[13px] font-semibold text-mut">
            Nom complet <span className="font-normal">(pas encore géré par l'API)</span>
          </span>
          <input
            type="text"
            autoComplete="name"
            disabled
            title="Pas encore géré par l'API"
            className="min-h-12 rounded-control border border-ls bg-s2 px-3.5 text-[15px] text-mut outline-none disabled:cursor-not-allowed"
            {...register('name')}
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">Adresse e-mail</span>
          <input
            type="email"
            autoComplete="email"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'user-email-error' : undefined}
            className="min-h-12 rounded-control border border-ls bg-s1 px-3.5 text-[15px] text-ink outline-none"
            {...register('email')}
          />
          {errors.email && (
            <p id="user-email-error" role="alert" className="text-[13px] text-ko">
              {errors.email.message}
            </p>
          )}
        </label>

        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">Rôle</span>
          <div role="radiogroup" aria-label="Rôle" className="grid grid-cols-2 gap-2">
            {ROLE_OPTIONS.map((option) => {
              const locked = lockedRole === option.value
              return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={role === option.value}
                disabled={locked}
                title={locked ? lockedRoleReason : undefined}
                onClick={() => setValue('role', option.value)}
                className="flex flex-col items-start gap-0.5 rounded-control p-3 text-left disabled:cursor-not-allowed disabled:opacity-50"
                style={
                  role === option.value
                    ? { border: '1px solid var(--lane)', boxShadow: '0 0 0 1px var(--lane)', background: 'var(--lanes)' }
                    : { border: '1px solid var(--ln)', background: 'var(--s1)' }
                }
              >
                <span className="text-[13px] font-semibold">{option.label}</span>
                <span className="text-xs text-mut">{option.help}</span>
              </button>
              )
            })}
          </div>
        </div>

        {!isEdit && (
          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">Mot de passe initial</span>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? 'user-password-error' : undefined}
                  className="min-h-12 w-full rounded-control border border-ls bg-s1 px-3.5 pr-11 text-[15px] text-ink outline-none"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-control text-mut hover:text-ink"
                >
                  {showPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
                </button>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Générer un mot de passe"
                onClick={() => {
                  setValue('password', generatePassword())
                  setShowPassword(true)
                }}
              >
                <RefreshCw aria-hidden="true" size={16} />
              </Button>
            </div>
            {errors.password && (
              <p id="user-password-error" role="alert" className="text-[13px] text-ko">
                {errors.password.message}
              </p>
            )}
          </label>
        )}

        <p className="m-0 rounded-control bg-s2 p-3.5 text-[13px] leading-5 text-mut">
          {isEdit
            ? "La modification du rôle prend effet à la prochaine connexion de l'utilisateur."
            : 'Ce mot de passe temporaire devra être changé à la première connexion.'}
        </p>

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
          <Button type="submit" disabled={pending}>
            {pending ? 'En cours…' : isEdit ? 'Enregistrer' : 'Créer le compte'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

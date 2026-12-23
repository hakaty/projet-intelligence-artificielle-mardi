import { zodResolver } from '@hookform/resolvers/zod'
import { AlertTriangle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ApiError } from '@/api/client'
import { useAuth } from '@/auth/AuthProvider'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'

const connexionSchema = z.object({
  email: z.string().email('Adresse e-mail invalide'),
  password: z.string().min(8, '8 caractères minimum'),
})

type ConnexionForm = z.infer<typeof connexionSchema>

function loginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return 'E-mail ou mot de passe incorrect. Après 5 essais, le compte est bloqué 15 minutes.'
    }
    if (error.status === 429) {
      return error.message
    }
    return error.message || 'Serveur injoignable. Réessayez dans un instant.'
  }
  return 'Serveur injoignable. Réessayez dans un instant.'
}

export function ConnexionPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const requestedPath = (location.state as { from?: { pathname: string } } | null)?.from?.pathname
  // Ne jamais renvoyer une connexion réussie vers /interdit : un 403 juste avant la
  // déconnexion ne doit pas ramener le compte (même différent) sur l'écran d'accès refusé.
  const redirectTo = requestedPath && requestedPath !== '/interdit' ? requestedPath : '/analyse'

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ConnexionForm>({ resolver: zodResolver(connexionSchema) })

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFormError(null)
    setIsSubmitting(true)
    try {
      await login(email, password)
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setFormError(loginErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  })

  return (
    <div className="grid min-h-screen bg-s0 text-ink lg:grid-cols-2">
      <div className="absolute top-6 right-6 lg:static lg:order-2 lg:flex lg:justify-end lg:p-10">
        <ThemeToggle />
      </div>

      <section
        aria-hidden="true"
        className="hidden flex-col justify-between bg-ink p-10 text-white lg:order-1 lg:flex"
      >
        <div className="flex items-center gap-3">
          <span className="flex size-8 flex-col items-center justify-center gap-[3px] rounded-control bg-white/10">
            <span className="h-[3px] w-3.5 rounded-xs bg-lane" />
            <span className="h-[3px] w-3.5 rounded-xs bg-lane opacity-55" />
            <span className="h-[3px] w-3.5 rounded-xs bg-lane opacity-25" />
          </span>
          <span className="text-[17px] font-semibold tracking-tight">Comptage YOLO</span>
        </div>
        <div className="flex flex-col gap-4">
          <h2 className="m-0 text-4xl leading-tight font-semibold tracking-tight">
            Comptez sans compter.
          </h2>
          <p className="max-w-sm text-white/70">
            Déposez une vidéo de carrefour, tracez une ligne : YOLO26n détecte, suit et compte
            chaque véhicule, par classe et par sens.
          </p>
        </div>
        <p className="text-xs text-white/50">Module Applications intelligentes · S2 · sujet n°8</p>
      </section>

      <section className="flex flex-col justify-center gap-8 px-6 py-16 lg:order-1 lg:px-20">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 text-3xl font-semibold tracking-tight">Connexion</h1>
          <p className="m-0 text-mut">Accès réservé aux comptes créés par l'administrateur.</p>
        </div>

        <form onSubmit={onSubmit} className="flex max-w-sm flex-col gap-5" noValidate>
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-control px-4 py-3 text-[13px] leading-5"
              style={{
                color: 'var(--ko)',
                backgroundColor: 'color-mix(in srgb, var(--ko) 14%, transparent)',
              }}
            >
              <AlertTriangle size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label htmlFor="email" className="text-[13px] font-semibold">
              Adresse e-mail
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
              className="min-h-11 rounded-control border border-ls bg-s1 px-4 text-[15px] text-ink"
              {...register('email')}
            />
            {errors.email && (
              <p id="email-error" role="alert" className="text-[13px] text-ko">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="password" className="text-[13px] font-semibold">
              Mot de passe
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? 'password-error' : undefined}
                className="min-h-11 w-full rounded-control border border-ls bg-s1 px-4 pr-12 text-[15px] text-ink"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-control text-mut hover:text-ink"
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            {errors.password && (
              <p id="password-error" role="alert" className="text-[13px] text-ko">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button type="submit" disabled={isSubmitting} className="mt-2 w-full justify-center">
            {isSubmitting ? (
              <>
                <Loader2 size={18} aria-hidden="true" className="animate-spin" />
                Connexion…
              </>
            ) : (
              <>
                Se connecter
                <ArrowRight size={18} aria-hidden="true" />
              </>
            )}
          </Button>

          <p className="text-[13px] text-mut">
            Mot de passe oublié ? Demandez une réinitialisation à l'administrateur de la
            plateforme.
          </p>
        </form>
      </section>
    </div>
  )
}

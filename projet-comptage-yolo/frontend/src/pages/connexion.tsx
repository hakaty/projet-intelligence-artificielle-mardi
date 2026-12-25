import { zodResolver } from '@hookform/resolvers/zod'
import { AlertTriangle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { useHealth } from '@/api/health'
import { ApiError } from '@/api/client'
import { useAuth } from '@/auth/AuthProvider'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { RoadScene } from '@/components/ui/road-scene'
import { Sep } from '@/components/ui/sep'
import { withMidDots } from '@/lib/text'

const STATS = [
  { value: '4', label: 'classes COCO' },
  { value: '2', label: 'sens de passage' },
  { value: '< 1 min', label: 'pour 2 min de vidéo' },
] as const

const connexionSchema = z.object({
  email: z.string().email('Adresse e-mail invalide'),
  password: z.string().min(8, '8 caractères minimum'),
})

type ConnexionForm = z.infer<typeof connexionSchema>

// eslint-disable-next-line react-refresh/only-export-components -- testée directement (401/429/503)
export function loginErrorMessage(error: unknown): string {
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
  const { data: health } = useHealth()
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
    <div className="relative min-h-screen bg-s0 text-ink">
      <div className="absolute top-6 right-6 z-10">
        <ThemeToggle />
      </div>

      <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
        <section
          aria-hidden="true"
          className="relative hidden flex-col justify-between gap-12 overflow-hidden bg-[#070a10] p-12 text-white lg:flex"
        >
          <RoadScene withLane />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(7,10,16,0.92) 0%, rgba(7,10,16,0.8) 35%, rgba(7,10,16,0.78) 70%, rgba(7,10,16,0.5) 100%)',
            }}
          />
          <div className="relative flex items-center gap-3">
            <span className="flex size-9 flex-col items-center justify-center gap-[3px] rounded-control bg-white/10">
              <span className="h-[3px] w-4 rounded-xs bg-lane" />
              <span className="h-[3px] w-4 rounded-xs bg-lane opacity-55" />
              <span className="h-[3px] w-4 rounded-xs bg-lane opacity-25" />
            </span>
            <span className="text-lg font-semibold tracking-tight">Comptage YOLO</span>
          </div>
          <div className="relative flex max-w-lg flex-col gap-6">
            <h2 className="m-0 text-5xl leading-[1.05] font-semibold tracking-tight">
              Comptez sans compter.
            </h2>
            <p className="m-0 text-[15px] leading-6 text-white/60">
              Déposez une vidéo de carrefour, tracez une ligne : YOLO26n détecte, suit et compte
              chaque véhicule, par classe et par sens.
            </p>
            <div className="grid grid-cols-3 gap-4 pt-2">
              {STATS.map((stat) => (
                <div key={stat.label} className="flex flex-col gap-1 border-t border-[#263049] pt-4">
                  <span className="font-mono text-[28px] leading-8 font-medium">{stat.value}</span>
                  <span className="text-[13px] text-white/60">{stat.label}</span>
                </div>
              ))}
            </div>
          </div>
          <p className="relative m-0 text-xs text-white/50">
            {withMidDots('Module Applications intelligentes · S2 · sujet n°8')}
          </p>
        </section>

        <section className="flex flex-col justify-center gap-8 px-6 py-16 lg:px-20">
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
                backgroundColor: 'color-mix(in srgb, var(--ko) 10%, transparent)',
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

          <div className="flex items-center justify-between gap-3 border-t border-ln pt-6 text-xs text-mut">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2 rounded-full bg-ok" />
              Service en ligne
            </span>
            <span className="font-mono">
              API v1
              <Sep />
              YOLO26n
              <Sep />
              {health?.version ?? 'v…'}
            </span>
          </div>
        </form>
        </section>
      </div>
    </div>
  )
}

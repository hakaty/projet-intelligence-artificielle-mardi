import { Mic, Send, Square, X } from 'lucide-react'
import { useRef, type KeyboardEvent } from 'react'
import { Sep } from '@/components/ui/sep'
import { MAX_RECORDING_SECONDS, useVoiceRecorder } from './use-voice-recorder'

const WAVE_HEIGHTS = [8, 14, 22, 30, 18, 26, 34, 20, 12, 24, 32, 16, 10, 28, 36, 22, 14, 26, 18, 30, 12, 20, 28, 16]

function formatSeconds(total: number): string {
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

function ListeningBar({ seconds, onCancel, onStop }: { seconds: number; onCancel: () => void; onStop: () => void }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-4 rounded-card bg-s1 py-2 pr-2 pl-5"
      style={{ border: '2px solid var(--ko)', boxShadow: '0 0 0 6px var(--kos)' }}
    >
      <span
        className="assistant-rec-dot size-3 shrink-0 rounded-full"
        style={{ background: 'var(--ko)', boxShadow: '0 0 0 4px var(--kos)' }}
      />
      <span className="flex flex-col">
        <span className="text-[15px] font-semibold text-ink">Je vous écoute…</span>
        <span className="text-xs text-mut">
          Relâchez pour terminer
          <Sep />
          {MAX_RECORDING_SECONDS} s max
        </span>
      </span>
      <span aria-hidden="true" className="flex h-9 flex-1 items-center justify-center gap-[3px]">
        {WAVE_HEIGHTS.map((h, i) => (
          <span
            key={i}
            className="assistant-wave-bar w-1 rounded-xs"
            style={{
              height: h,
              background: 'var(--ko)',
              opacity: 0.45 + h / 60,
              animationDuration: `${700 + (i % 5) * 90}ms`,
              animationDelay: `${i * 45}ms`,
            }}
          />
        ))}
      </span>
      <span className="font-mono text-[15px] font-medium">{formatSeconds(seconds)}</span>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Annuler l'enregistrement"
        className="flex size-11 shrink-0 items-center justify-center rounded-control border border-ls bg-s1"
      >
        <X aria-hidden="true" size={18} />
      </button>
      <button
        type="button"
        onClick={onStop}
        aria-label="Terminer l'enregistrement"
        className="flex size-11 shrink-0 items-center justify-center rounded-control text-white"
        style={{ background: 'var(--ko)' }}
      >
        <Square aria-hidden="true" size={18} />
      </button>
    </div>
  )
}

function TranscribingBar() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[60px] items-center gap-4 rounded-card border border-ls bg-s1 px-5"
      style={{ boxShadow: 'var(--shmd)' }}
    >
      <span className="flex gap-1">
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            className="assistant-trans-dot size-2 rounded-full"
            style={{ background: 'var(--run)', animationDelay: `${delay}ms` }}
          />
        ))}
      </span>
      <span className="flex flex-col">
        <span className="text-[15px] font-semibold text-ink">Transcription en cours…</span>
        <span className="text-xs text-mut">sur notre serveur</span>
      </span>
    </div>
  )
}

export function Composer({
  draft,
  onDraftChange,
  onSend,
  sending,
}: {
  draft: string
  onDraftChange: (value: string) => void
  onSend: () => void
  sending: boolean
}) {
  const heldRef = useRef(false)
  const suppressClickRef = useRef(false)

  const voice = useVoiceRecorder((text) => onDraftChange(text))

  function startIfIdle() {
    if (voice.state === 'idle' || voice.state === 'denied' || voice.state === 'unavailable') void voice.start()
  }

  function stopIfRecording() {
    if (voice.state === 'recording') {
      voice.stop()
      suppressClickRef.current = true
    }
  }

  function handlePointerDown() {
    if (voice.state === 'idle') {
      heldRef.current = true
      void voice.start()
    }
  }

  function handlePointerUp() {
    if (heldRef.current) {
      heldRef.current = false
      stopIfRecording()
    }
  }

  function handleMicClick() {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    if (voice.state === 'recording') {
      voice.stop()
    } else {
      startIfIdle()
    }
  }

  function handleMicKeyDown(event: KeyboardEvent) {
    if (event.code === 'Space' && !event.repeat && voice.state === 'idle') {
      event.preventDefault()
      heldRef.current = true
      void voice.start()
    }
  }

  function handleMicKeyUp(event: KeyboardEvent) {
    if (event.code === 'Space' && heldRef.current) {
      event.preventDefault()
      heldRef.current = false
      stopIfRecording()
    }
  }

  function handleKeyDownTextarea(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (draft.trim() && !sending) onSend()
    }
  }

  if (voice.state === 'recording') {
    return <ListeningBar seconds={voice.seconds} onCancel={voice.cancel} onStop={voice.stop} />
  }

  if (voice.state === 'transcribing') {
    return <TranscribingBar />
  }

  return (
    <div className="flex flex-col gap-2">
      {voice.state === 'done' && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-control px-3.5 py-2.5 text-[13px] leading-5"
          style={{ background: 'var(--lanes)' }}
        >
          <span>
            <strong className="font-semibold">Transcrit depuis votre voix</strong>
            <Sep />
            vérifiez ou corrigez le texte avant d'envoyer.
          </span>
          <button
            type="button"
            onClick={() => {
              voice.reset()
              void voice.start()
            }}
            className="ml-auto min-h-9 rounded-control px-3 text-[13px] font-semibold hover:bg-s2"
          >
            Réenregistrer
          </button>
        </div>
      )}
      {(voice.state === 'denied' || voice.state === 'unavailable') && voice.errorMessage && (
        <p role="status" className="px-1 text-[13px] text-mut">
          {voice.errorMessage}
        </p>
      )}
      <div
        className="flex items-center gap-2 rounded-card bg-s1 py-2 pr-2 pl-4"
        style={{
          border: voice.state === 'done' ? '1px solid var(--lane)' : '1px solid var(--ls)',
          boxShadow: voice.state === 'done' ? '0 0 0 1px var(--lane), var(--shmd)' : 'var(--shmd)',
        }}
      >
        <textarea
          aria-label="Votre question"
          rows={1}
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={handleKeyDownTextarea}
          placeholder="Posez une question, ou maintenez le micro pour parler…"
          className="min-h-11 flex-1 resize-none border-0 bg-transparent py-2.5 text-[15px] text-ink outline-none"
        />
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onKeyDown={handleMicKeyDown}
          onKeyUp={handleMicKeyUp}
          onClick={handleMicClick}
          aria-pressed={false}
          aria-label="Parler (maintenir pour enregistrer)"
          title="Maintenir pour parler"
          className="flex size-11 shrink-0 items-center justify-center rounded-control border border-ls bg-s1 text-ink"
        >
          <Mic aria-hidden="true" size={18} />
        </button>
        <button
          type="button"
          onClick={onSend}
          disabled={!draft.trim() || sending}
          aria-label="Envoyer"
          className="flex size-11 shrink-0 items-center justify-center rounded-control bg-lane text-onlane disabled:opacity-50"
        >
          <Send aria-hidden="true" size={18} />
        </button>
      </div>
    </div>
  )
}

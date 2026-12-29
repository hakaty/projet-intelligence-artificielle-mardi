import { Copy, Square, ThumbsDown, ThumbsUp, Volume2 } from 'lucide-react'
import { useState } from 'react'
import type { SourceOutWithExtras, RagAskOutExtras } from '@/api/types'
import { parseAnswer } from '@/lib/citations'
import { SourceCard } from './source-card'

export interface AssistantMessageData {
  id: string
  role: 'assistant'
  text: string
  sources: SourceOutWithExtras[]
  extras?: RagAskOutExtras
}

export interface UserMessageData {
  id: string
  role: 'user'
  text: string
}

export type ChatMessage = UserMessageData | AssistantMessageData

export function AssistantMark() {
  return (
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 flex-col items-center justify-center gap-0.5 rounded-control bg-ink"
    >
      <span className="h-0.5 w-3 rounded-xs bg-lane" />
      <span className="h-0.5 w-3 rounded-xs bg-lane opacity-55" />
      <span className="h-0.5 w-3 rounded-xs bg-lane opacity-25" />
    </span>
  )
}

export function UserBubble({ text }: { text: string }) {
  return (
    <div
      className="max-w-[70%] self-end rounded-[16px_16px_4px_16px] bg-ink px-4 py-3 text-[15px] text-s1"
      style={{ whiteSpace: 'pre-wrap' }}
    >
      {text}
    </div>
  )
}

function speakableText(text: string): string {
  return text.replace(/\[\d+\]/g, '')
}

export function AssistantBubble({ message }: { message: AssistantMessageData }) {
  const [highlighted, setHighlighted] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<0 | 1 | -1>(0)
  const [speaking, setSpeaking] = useState(false)
  const tokens = parseAnswer(message.text)
  const isAbstention = message.sources.length === 0

  function toggleSource(index: number) {
    setHighlighted((current) => (current === index ? null : index))
  }

  function handleSpeak() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    const utterance = new SpeechSynthesisUtterance(speakableText(message.text))
    utterance.lang = 'fr-FR'
    utterance.onend = () => setSpeaking(false)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
    setSpeaking(true)
  }

  function handleCopy() {
    const lines = [message.text]
    if (message.sources.length > 0) {
      lines.push('', 'Sources :')
      message.sources.forEach((source, index) => {
        lines.push(`${index + 1}. ${source.document} · ${source.article} — ${source.excerpt}`)
      })
    }
    void navigator.clipboard?.writeText(lines.join('\n'))
  }

  return (
    <div className="flex max-w-[88%] gap-3">
      <AssistantMark />
      <div
        className="flex flex-1 flex-col gap-3 rounded-[4px_16px_16px_16px] border bg-s1 p-4 shadow-sm"
        style={isAbstention ? { borderStyle: 'dashed', borderColor: 'var(--ls)' } : { borderColor: 'var(--ln)' }}
      >
        {isAbstention && (
          <span
            className="inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
            style={{ background: 'var(--pends)', color: 'var(--pend)' }}
          >
            Pas de source assez pertinente
          </span>
        )}

        <p className="m-0 text-[15px] leading-6 text-ink">
          {tokens.map((token, i) => {
            if (token.type === 'text') return <span key={i}>{token.value}</span>
            const source = message.sources[token.index]
            if (!source) return <span key={i}>{token.raw}</span>
            return (
              <button
                key={i}
                type="button"
                onClick={() => toggleSource(token.index)}
                aria-label={`Voir la source ${token.index + 1}`}
                className="mx-0.5 inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-md px-1.5 align-[1px] font-mono text-xs font-semibold"
                style={
                  highlighted === token.index
                    ? { background: 'var(--lane)', color: 'var(--onlane)' }
                    : { background: 'var(--lanes)', color: 'var(--lanek)' }
                }
              >
                {token.index + 1}
              </button>
            )
          })}
        </p>

        {message.sources.length > 0 && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {message.sources.map((source, index) => (
              <SourceCard
                key={index}
                source={source}
                index={index}
                highlighted={highlighted === index}
                onToggle={() => toggleSource(index)}
              />
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1 border-t border-ln pt-2">
          <button
            type="button"
            aria-pressed={feedback === 1}
            aria-label="Réponse utile"
            onClick={() => setFeedback((f) => (f === 1 ? 0 : 1))}
            className="flex size-9 items-center justify-center rounded-control"
            style={feedback === 1 ? { background: 'var(--lanes)', color: 'var(--lanek)' } : { color: 'var(--mut)' }}
          >
            <ThumbsUp aria-hidden="true" size={16} />
          </button>
          <button
            type="button"
            aria-pressed={feedback === -1}
            aria-label="Réponse pas utile"
            onClick={() => setFeedback((f) => (f === -1 ? 0 : -1))}
            className="flex size-9 items-center justify-center rounded-control"
            style={feedback === -1 ? { background: 'var(--lanes)', color: 'var(--lanek)' } : { color: 'var(--mut)' }}
          >
            <ThumbsDown aria-hidden="true" size={16} />
          </button>
          <button
            type="button"
            aria-pressed={speaking}
            onClick={handleSpeak}
            className="flex min-h-9 items-center gap-1.5 rounded-control px-2.5 text-[13px] font-semibold"
            style={speaking ? { background: 'var(--lanes)', color: 'var(--lanek)' } : { color: 'var(--ink)' }}
          >
            {speaking ? <Square aria-hidden="true" size={16} /> : <Volume2 aria-hidden="true" size={16} />}
            {speaking ? 'Arrêter la lecture' : 'Écouter'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="flex min-h-9 items-center gap-1.5 rounded-control px-2.5 text-[13px] font-semibold text-mut hover:text-ink"
          >
            <Copy aria-hidden="true" size={16} />
            Copier
          </button>
          {!isAbstention && (
            <span className="ml-auto font-mono text-[11px] text-mut">
              {message.sources.length} source{message.sources.length > 1 ? 's' : ''} citée
              {message.sources.length > 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { transcribeAudio } from '@/api/rag'

export type VoiceState = 'idle' | 'recording' | 'transcribing' | 'done' | 'denied' | 'unavailable'

export const MAX_RECORDING_SECONDS = 30

/**
 * Micro : maintenir ou cliquer pour enregistrer (MediaRecorder), 30 s max, puis
 * transcription via `POST /v1/rag/transcribe`. Rien n'est gardé côté navigateur une fois
 * la transcription obtenue (ou l'enregistrement annulé) : le flux audio n'est jamais
 * sauvegardé, seul le texte transcrit est reporté à l'appelant.
 */
export function useVoiceRecorder(onTranscribed: (text: string) => void) {
  const [state, setState] = useState<VoiceState>('idle')
  const [seconds, setSeconds] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const intervalRef = useRef<number | null>(null)
  const maxTimeoutRef = useRef<number | null>(null)

  function clearTimers() {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    if (maxTimeoutRef.current !== null) {
      window.clearTimeout(maxTimeoutRef.current)
      maxTimeoutRef.current = null
    }
  }

  function stopStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }

  async function handleStopped() {
    const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
    chunksRef.current = []
    setState('transcribing')
    try {
      const { text } = await transcribeAudio(blob)
      setState('done')
      onTranscribed(text)
    } catch (error) {
      setState('unavailable')
      setErrorMessage(error instanceof Error ? error.message : 'Dictée indisponible : tapez votre question.')
    }
  }

  async function start() {
    if (state === 'recording') return
    setErrorMessage(null)
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setState('unavailable')
      setErrorMessage('Micro non disponible sur cet appareil ou ce navigateur : tapez votre question.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        void handleStopped()
      }
      recorderRef.current = recorder
      recorder.start()
      setSeconds(0)
      setState('recording')
      intervalRef.current = window.setInterval(() => setSeconds((value) => value + 1), 1000)
      maxTimeoutRef.current = window.setTimeout(() => stop(), MAX_RECORDING_SECONDS * 1000)
    } catch {
      setState('denied')
      setErrorMessage('Micro refusé : autorisez l’accès au micro pour dicter votre question.')
    }
  }

  function stop() {
    clearTimers()
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    }
    stopStream()
  }

  function cancel() {
    clearTimers()
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null
      recorder.stop()
    }
    stopStream()
    chunksRef.current = []
    setState('idle')
  }

  function reset() {
    setState('idle')
    setErrorMessage(null)
  }

  useEffect(
    () => () => {
      clearTimers()
      stopStream()
    },
    [],
  )

  return { state, seconds, errorMessage, start, stop, cancel, reset }
}

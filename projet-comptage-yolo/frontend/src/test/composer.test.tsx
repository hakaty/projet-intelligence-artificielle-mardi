import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Composer } from '@/components/assistant/composer'

function Wrapper() {
  return <Composer draft="" onDraftChange={() => {}} onSend={() => {}} sending={false} />
}

describe('Composer — micro', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    // @ts-expect-error -- nettoyage du stub posé par un test précédent
    delete navigator.mediaDevices
  })

  it("micro indisponible dans ce navigateur : message « tapez votre question »", async () => {
    const user = userEvent.setup()
    render(<Wrapper />)

    await user.click(screen.getByLabelText('Parler (maintenir pour enregistrer)'))

    expect(await screen.findByText(/tapez votre question/)).toBeInTheDocument()
  })

  it('permission micro refusée : message clair', async () => {
    // @ts-expect-error -- stub minimal de MediaRecorder pour passer la vérification de disponibilité
    global.MediaRecorder = class {
      start() {}
      stop() {}
    }
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockRejectedValue(new DOMException('Permission denied')) },
    })

    const user = userEvent.setup()
    render(<Wrapper />)

    await user.click(screen.getByLabelText('Parler (maintenir pour enregistrer)'))

    expect(await screen.findByText(/Micro refusé/)).toBeInTheDocument()
  })
})

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { ThemeToggle } from '@/components/theme-toggle'
import { ThemeProvider } from '@/lib/theme'

afterEach(() => {
  document.documentElement.removeAttribute('data-theme')
  window.localStorage.clear()
})

describe('ThemeToggle', () => {
  it('change data-theme sur <html> au clic', async () => {
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    )

    const initialTheme = document.documentElement.getAttribute('data-theme')
    expect(['jour', 'nuit']).toContain(initialTheme)

    await user.click(screen.getByRole('button'))

    const nextTheme = document.documentElement.getAttribute('data-theme')
    expect(nextTheme).not.toBe(initialTheme)
    expect(['jour', 'nuit']).toContain(nextTheme)
  })
})

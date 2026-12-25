import { defineConfig, devices } from '@playwright/test'

const isCI = !!process.env.CI

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // 1 relance en CI : tolère un test isolément instable (lenteur machine) sans masquer
  // une régression systématique (qui échoue aussi à la relance).
  retries: isCI ? 1 : 0,
  reporter: [['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    // Coupe les animations (fondu de page, etc.) : captures stables, tests moins flaky.
    reducedMotion: 'reduce',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Caméra/micro factices : nécessaire pour simuler l'enregistrement du micro
        // (écran Assistant, F06) sans matériel réel ni permission interactive.
        launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
      },
    },
  ],
  webServer: {
    // En CI : build + preview (serveur de prod), données simulées forcées (pas de backend
    // disponible dans le job frontend). En local : serveur de dev, réutilisé s'il tourne déjà.
    command: isCI ? 'npm run build && npm run preview -- --port 5173 --strictPort' : 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !isCI,
    env: isCI ? { VITE_USE_MOCKS: 'true' } : undefined,
  },
})

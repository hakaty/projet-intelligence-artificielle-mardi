import { rm } from 'node:fs/promises'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** `public/mock/` (fixtures jouées par les données simulées, ex. vidéo annotée de démo) ne
 * doit pas finir dans une build de production réelle (`VITE_USE_MOCKS` ≠ "true") : Vite
 * copie tout `public/` tel quel quel que soit le mode, donc on retire ce sous-dossier du
 * résultat juste après le build, seulement quand les mocks ne sont pas explicitement forcés
 * (dev, tests, CI : `VITE_USE_MOCKS=true`, le dossier reste). */
function stripMockAssetsFromProduction(mocksForced: boolean): Plugin {
  return {
    name: 'strip-mock-assets-from-production',
    apply: 'build',
    async closeBundle() {
      if (mocksForced) return
      await rm(path.resolve(__dirname, 'dist/mock'), { recursive: true, force: true })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiUrl = env.VITE_API_URL || 'http://localhost:8000'
  const mocksForced = env.VITE_USE_MOCKS === 'true'

  return {
    plugins: [react(), tailwindcss(), stripMockAssetsFromProduction(mocksForced)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      // Le backend FastAPI n'a pas de CORS : on passe par ce proxy en dev.
      proxy: {
        '/api': {
          target: apiUrl,
          changeOrigin: true,
          rewrite: (requestPath) => requestPath.replace(/^\/api/, ''),
        },
      },
    },
  }
})

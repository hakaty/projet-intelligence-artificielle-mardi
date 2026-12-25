// Lance e2e/captures.spec.ts (exclu de `npm run e2e` par défaut, voir ce fichier) avec
// la variable d'environnement PW_CAPTURES=1 qui lève le `test.skip`. Un script Node plutôt
// qu'un `VAR=1 commande` dans package.json : ça fonctionne aussi bien sous PowerShell/cmd
// (Windows) que sous un shell POSIX, sans dépendance supplémentaire (ex. cross-env).
import { spawnSync } from 'node:child_process'

const result = spawnSync('npx', ['playwright', 'test', 'e2e/captures.spec.ts', '--project=chromium'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, PW_CAPTURES: '1' },
})

process.exit(result.status ?? 1)

# frontend/ — Interface React · Membre 3 : Youssef Hakati (et chef de projet)

Fonctionnalités du cahier des charges : FE1 à FE14 · les 15 écrans de la maquette.

## Créer le projet (une seule fois, par Youssef)

```bash
cd projet-comptage-yolo/frontend
npm create vite@latest . -- --template react-ts
npm install
npm install -D tailwindcss @tailwindcss/vite
npx shadcn@latest init
npm install react-router-dom @tanstack/react-query axios react-hook-form zod recharts react-dropzone
npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom
npm run dev                     # http://localhost:5173
```

Puis importer `design-tokens.css` dans `src/index.css` : couleurs, couleurs par classe et
thèmes Jour / Nuit, exactement comme dans la maquette.

## Règles

- Police : Overpass (texte) et Overpass Mono (chiffres).
- Un seul bouton jaune (`--lane`) par écran.
- L'API est à `http://localhost:8000` ; tant qu'une route répond 503, utiliser des données simulées.
- Le jeton d'accès reste en mémoire, jamais dans `localStorage`.

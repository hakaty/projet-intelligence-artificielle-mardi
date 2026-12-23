# CLAUDE.md — frontend/ (Membre 3 · Youssef Hakati, chef de projet)

Règles que toute tâche F01 → F11 doit respecter. Lis aussi `../docs/GUIDE-EQUIPE.md` et
`../docs/cahier-des-charges/Cahier-des-charges-Comptage-YOLO.md`.

## Rôle et stack

Interface web du comptage de véhicules YOLO : React + TypeScript + Vite + Tailwind CSS +
shadcn/ui. L'interface ne contient **aucune logique ML** : elle consomme uniquement l'API
FastAPI de Malak (Membre 2).

Librairies imposées :
- Routage : `react-router-dom`
- Appels API et cache : `@tanstack/react-query` + `axios`
- Formulaires et validation : `react-hook-form` + `zod`
- Graphiques : `recharts`
- Dépôt de fichiers : `react-dropzone` (+ `react-konva` pour la ligne de comptage déplaçable)
- Tests : `vitest` + `@testing-library/react`

Commandes (voir aussi `frontend/README.md`) :
```bash
cd projet-comptage-yolo/frontend
npm install
npm run dev          # http://localhost:5173
npm run lint
npm run typecheck    # ou: npx tsc --noEmit
npm test
npm run build
```

## Système visuel (8 règles de la maquette)

1. Police **Overpass** (texte), **Overpass Mono** (chiffres, noms de fichiers, codes).
2. Tailles : 13 px (petits textes), 15 px (texte), 24 px (titres de page), grands chiffres
   en mono (48 à 96 px).
3. Couleurs : fond `--s0`, cartes blanches `--s1`, texte `--ink`, texte secondaire `--mut`.
4. **Un seul bouton jaune** (`--lane` #FFC531) par écran : l'action principale.
5. Couleurs par classe partout (vidéo, tuiles, graphiques) : voiture `--car`, moto `--moto`,
   bus `--bus`, camion `--truck`.
6. Mise en page : barre latérale fixe 248 px, en-tête compact collé en haut (fil d'Ariane
   13 px + titre 24 px, étapes/actions à droite), cartes arrondies à 16 px, grille de 8 px.
7. Accessibilité : zones cliquables ≥ 44 px, libellé sur chaque champ, focus visible.
8. Animations : 150 à 300 ms ; changement de page en fondu ; compteur des résultats qui
   défile ; coupées si `prefers-reduced-motion`.

## Écrans → capture → route → API

| # | Écran | Capture(s) | Route proposée | Appels API |
|---|---|---|---|---|
| 0 | Connexion | `Connexion.png`, `Connexion_showError.png` | `/connexion` | `POST /auth/token` |
| 1 | Nouvelle analyse · média | `Main.png`, `Main_nuit.png` | `/analyse` | — |
| 1b | Caméras 511NY | `Cameras.png` | `/cameras` | `GET /v1/cameras`, `POST /v1/cameras/{id}/capture` |
| 2 | Ligne et réglages | `Reglages.png` | `/analyse/reglages` | `POST /v1/count/video` |
| 3 | Comptage en cours | `Traitement.png`, `Traitement_echec.png` | `/analyse/:jobId` | `GET /v1/jobs/{job_id}` toutes les 2 s |
| 4 | Résultats vidéo | `Resultats.png`, `Resultats_nuit.png` | `/resultats/:jobId` | `GET /v1/jobs/{job_id}` |
| 4b | Résultat image | `ImageResultat.png` | `/resultats/image/:id` | `POST /v1/detect/image` |
| 5 | Historique | `Historique.png`, `_vide`, `_chargement` | `/historique` | `GET /v1/history` |
| 6 | Assistant (+ micro) | `Assistant.png`, `_ecoute`, `_nuit` | `/assistant` | `POST /v1/rag/ask` (puis `/v1/rag/transcribe`) |
| 7 | Accès refusé | `Interdit.png` | sur réponse 403 | — |
| A1 | Comptes (admin) | `AdminComptes.png`, `_modal` | `/admin/comptes` | `GET /v1/admin/users` (à venir, Malak) |
| A2 | Corpus RAG (admin) | `AdminCorpus.png` | `/admin/corpus` | `/v1/rag/documents` (M4) |
| A3 | Supervision (admin) | `AdminSupervision.png` | `/admin/supervision` | `GET /health` (+ à venir, Malak) |
| 8 | Mobile | `Mobile.png` | mêmes routes, mise en page étroite | — |

Le menu « Administration » ne s'affiche que si le rôle du jeton est `admin`.

## Cible visuelle et styles exacts

- Pixel près : `../docs/maquette/captures/*.png` (23 images, états compris : `_nuit`,
  `_vide`, `_chargement`, `_echec`, `_showError`, `_modal`, `_ecoute`).
- Tailles/marges/couleurs exactes : ouvrir `../docs/maquette/html-statique/*.html` dans
  Chrome → Inspecter (styles en ligne, faciles à recopier en classes Tailwind).
- Données d'exemple et logique d'état (onglets, sélection, filtres) :
  `../docs/maquette/sources/*.dc.html` → bloc `<script type="text/x-dc">`.
- Jetons de design à importer dans `src/index.css` : `../docs/maquette/design-tokens.css`
  (`--lane`, `--car`, `--moto`, `--bus`, `--truck`…, `data-theme="jour" / "nuit"`).

## SKILL UI/UX PRO MAX

Utiliser le skill `ui-ux-pro-max` à chaque écran :
- **Avant de coder** : interroger le skill pour les bonnes pratiques d'accessibilité,
  d'interaction, de responsive et d'état (vide, chargement, erreur) pour ce type d'écran.
- **En relecture finale** : repasser l'écran codé au skill pour vérifier contrastes,
  tailles de zones cliquables (≥ 44 px), focus clavier, retours visuels, et la version
  mobile.

**Priorité absolue : la maquette et `design-tokens.css` passent avant le skill.** Ne
jamais changer les couleurs, polices, tailles, espacements ni la mise en page donnés par
la maquette à cause d'une suggestion du skill générique. Le skill sert à **améliorer**
l'accessibilité et l'UX dans le cadre déjà fixé par la maquette, jamais à la redessiner.

## Contrat API (lecture seule)

- `backend/app/api/schemas.py` : tous les formats d'échange (`Token`, `DetectionOut`,
  `CountOut`, `JobOut`, `RagAskOut`, `CameraOut`…).
- `backend/app/api/routes.py` : routes réellement exposées, codes d'erreur (401, 403, 404,
  422, 503).
- Ces deux fichiers sont **lus, jamais modifiés** depuis `frontend/`. Si un format doit
  changer, c'est à Malak (Membre 2) de le faire ; en parler d'abord à toute l'équipe.

## Données simulées

- Tant qu'une route répond `503` (module non livré) ou que l'API n'est pas encore
  branchée, utiliser des données simulées dans le **même format** que `schemas.py`.
- Les valeurs des données simulées viennent de `../docs/maquette/sources/*.dc.html`
  (déjà cohérentes avec la maquette).
- Une route qui répond `503` reste normale et volontaire (section 5 du guide) : ne pas la
  traiter comme un bug, garder la donnée simulée jusqu'à ce que le module soit livré.

## Sécurité

- Le jeton d'accès reste **en mémoire** (state React / contexte), jamais dans
  `localStorage`, `sessionStorage`, ni un cookie posé en JavaScript.
- Aucun secret dans le front : pas de clé API, pas de mot de passe en dur.
- La clé `NY511_API_KEY` n'existe **que côté backend** ; le front ne l'appelle jamais
  directement, il passe par `/v1/cameras`.

## Périmètre

- Modifier uniquement `projet-comptage-yolo/frontend/` et `projet-comptage-yolo/docs/`.
- Ne jamais modifier `backend/`, `ml/`, `rag/`, ni les dossiers `TP/`.
- `docker-compose.yml` et `.github/workflows/` : seulement si la tâche le demande
  explicitement, en le signalant clairement (propriétaire réel : Malak, Membre 2).

## Interdits

- `window.alert`, `window.confirm`, `window.prompt`.
- Tout secret (clé, mot de passe, jeton en dur) dans le code ou les commits.
- `node_modules/`, `.env` (sauf `.env.example`), `.claude/` dans Git.

## Fin de tâche (avant de proposer un commit)

1. `npm run lint`, typecheck, `npm test`, `npm run build` : tous verts.
2. Relecture de l'écran avec le skill `ui-ux-pro-max` (accessibilité, états, mobile).
3. Rapport court : ce qui a été fait, ce qui reste en données simulées, captures
   comparées.
4. Checklist de la tâche (OUI/NON) remplie avant tout commit.

## Git

- Auteur des commits : `hakaty <youssefhakatii@gmail.com>`.
- Une branche par tâche : `m3/fXX-nom-court`.
- Jamais de push direct sur `main` (règle `protection-main` du dépôt).
- N'ajouter au commit que les chemins listés explicitement dans la section « PUSH
  GITHUB » de chaque tâche — jamais un `git add -A` ou `git add .` large.
- Interdit sans mon accord explicite : `git reset --hard`, `git checkout -- <fichier>`,
  `git restore`, `git clean`, `git stash drop`, `git push --force`. Avant tout changement
  de branche ou rebase, lancer `git status` ; s'il y a des fichiers modifiés hors de ma
  tâche, s'arrêter et me demander.

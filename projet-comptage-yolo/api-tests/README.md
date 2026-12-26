# api-tests/ — Collection Bruno (Membre 2)

Collection versionnée couvrant le parcours API du cahier des charges (§ 6.4) :
connexion, profil, détection image, envoi de vidéo, suivi du job, question au RAG,
cas 401 et cas 413. Les requêtes sont des fichiers `.bru` suivis par Git ; les secrets
ne le sont jamais.

## Lancement

```bash
cd projet-comptage-yolo
docker compose up -d --build
# renseigner demoPassword dans une copie locale non suivie de environments/local.bru
npx @usebruno/cli run api-tests --env local
```

Dans l'application Bruno (gratuite, licence MIT) : ouvrir le dossier `api-tests/`,
sélectionner l'environnement `local` puis exécuter la collection dans l'ordre (`seq`).
Le jeton JWT renvoyé par `01-connexion.bru` est stocké en mémoire par
`bru.setVar("token", ...)` et réutilisé par les requêtes suivantes ; `04-count-video.bru`
stocke de même `jobId` pour `05-get-job.bru`.

## Cas 413 (fichier > 50 Mo) et Vidéo de test (carrefour-test.mp4)

Les fichiers vidéo (`gros-video.mp4` pour le cas 413 et `carrefour-test.mp4` pour le comptage) ne sont pas versionnés. Les créer localement dans `api-tests/fixtures/` avant de lancer la collection :

- Créer `gros-video.mp4` (> 50 Mo) : 
  - Windows : `fsutil file createnew api-tests\fixtures\gros-video.mp4 52428801`
  - Linux/macOS : `truncate -s 51M api-tests/fixtures/gros-video.mp4`

- Ajouter `carrefour-test.mp4` dans `api-tests/fixtures/` (ex: via `cp`).

## Secrets

`demoPassword` reste vide dans `environments/local.bru` (versionné) : le renseigner dans
un fichier d'environnement local ignoré par Git (`environments/*.local.bru`) ou via une
variable d'environnement. Aucun jeton, mot de passe ni clé API n'est écrit dans les `.bru`.

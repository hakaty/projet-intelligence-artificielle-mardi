# Déploiement — Comptage de véhicules avec YOLO

Procédure complète du cahier des charges (§ 6.7, livrable L7). Toutes les commandes
sont lancées depuis le dossier `projet-comptage-yolo/` du dépôt.

## 1. Prérequis

- Docker Engine + plugin Compose v2 (`docker compose version`).
- Le poids du modèle `ml/yolo26n.pt` (fichier ignoré par Git, ~5,5 Mo ; récupéré depuis
  MLflow ou fourni avec le projet).
- Un fichier `.env` local (ignoré par Git, jamais commité) copié depuis `.env.example`.

| Variable | Rôle |
| --- | --- |
| `JWT_SECRET` | Clé de signature des jetons JWT (HS256) ; obligatoire en production |
| `DEMO_PASSWORD` | Mot de passe initial des deux comptes de démonstration ; si absent, aucun compte n'est créé |
| `DATABASE_URL` | URL de la base SQLite (par défaut `sqlite:///./backend/data/app.db`) |
| `QDRANT_URL` | Adresse interne de Qdrant, positionnée par Compose à `http://qdrant:6333` |
| `RAG_DATA_DIR` | Répertoire des données du RAG, monté en volume (`/srv/rag/data`) |
| `MODELE_LOCAL` | Chemin du modèle dans le conteneur (`/srv/ml/yolo26n.pt`) |
| `NY511_API_KEY` | Clé de l'API externe 511NY (caméras de New York) |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | Paramètres du LLM utilisé par l'assistant RAG |

Aucune valeur réelle n'apparaît dans ce document ni dans `.env.example`.

## 2. Lancement local avec Docker Compose

```bash
cd projet-comptage-yolo
cp .env.example .env          # puis renseigner les variables ci-dessus
# placer yolo26n.pt dans ml/
docker compose up -d --build
docker compose ps
```

Services lancés : `api` (FastAPI sur `8000`), `web` (interface React + nginx sur `3000`,
proxy `/api` vers l'API), `mlflow` (`5000`) et `qdrant` (`6333`).

Le conteneur `api` tourne avec l'utilisateur non-root `appuser` (UID 10001) et déclare un
`healthcheck` sur `/health` : `docker compose ps` doit afficher `(healthy)` après quelques
secondes. Les fichiers téléversés et la base SQLite sont persistés dans le volume nommé
`media` monté sur `/srv/backend/data`, le modèle en lecture seule et le corpus RAG en volume.
Cache Hugging Face dans le volume media (`HF_HOME`) : les modèles de l'assistant ne sont
téléchargés qu'une fois ; nginx attend jusqu'à 300 s sur `/api/`.

**Mise à jour d'une base existante :** `init_db()` appelle `_migrer()` au démarrage
(`backend/app/db.py`). Les bases créées par une version précédente sont mises à jour
automatiquement (suppression de `users.disabled`, conversion `disabled = 1` → `active = 0`,
ajout de `count_results.extras` et `annotated_path`). Après une mise à jour,
`docker compose up -d --build` suffit : **ne pas supprimer le volume `media`**.

## 3. Vérification post-déploiement

```bash
curl -fsS http://localhost:8000/health
# {"status":"ok","version":"0.1.0"}
```

Test de fumée (image de référence fournie avec le front) :

```bash
TOKEN=$(curl -fsS -X POST http://localhost:8000/auth/token \
  -d "username=user@exemple.ma&password=$DEMO_PASSWORD" | python -c "import sys,json; print(json.load(sys.stdin)['access_token'])")
curl -fsS -X POST http://localhost:8000/v1/detect/image \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@frontend/e2e/fixtures/trafic-test.png;type=image/png" \
  -F "confidence=0.5"
```

Parcours API complet (connexion, vidéo, suivi du job, RAG, 401, 413) :
`npx @usebruno/cli run api-tests --env local` (voir `api-tests/README.md`).
L'interface est accessible sur `http://localhost:3000`.

## 4. Déploiement sur un serveur (§ 6.7)

1. Push sur `main` → CI `.github/workflows/projet.yml` (jobs `backend`, `frontend`, `ml`).
2. Construction et publication des images dans un registre (GHCR ou Docker Hub) ;
   **étape non automatisée à ce jour** : les images sont construites localement par
   `docker compose build`.
3. Sur le serveur cible : copier le dépôt, `.env`, `ml/yolo26n.pt`, puis
   `docker compose pull && docker compose up -d`.
4. Renseigner les secrets dans l'environnement du serveur (jamais dans le dépôt).
5. Vérifier `/health` et le test de fumée ci-dessus ; `docker compose ps` doit afficher
   `api ... (healthy)`.
6. **Retour arrière** : reprendre le tag d'image précédent (ou `git revert` du commit de
   déploiement), puis `docker compose pull && docker compose up -d` ; le volume `media`
   est conservé et la base est relue telle quelle (ou migrée si l'image précédente est
   plus ancienne, grâce à `_migrer()`).

## 5. État réel et écarts assumés

- **Pas d'URL en ligne déployée** : aucun hébergement cloud (VM, Render, Railway,
  Hugging Face Spaces) n'a été mis à disposition pour ce projet ; la démonstration est
  faite en local avec `docker compose up --build`. La procédure ci-dessus permet de
  déployer sur une VM en quelques minutes dès qu'un serveur est disponible.
- **HTTPS en production non configuré** (cible § 4) : nginx sert l'interface en HTTP
  sur le port 3000 et l'API en HTTP sur 8000 ; un reverse proxy TLS (Caddy/Traefik)
  doit être placé devant en production.
- **Durée vidéo ≤ 2 min** (cible § 4) : vérifiée côté navigateur
  (`frontend/src/lib/media-validation.ts`), pas côté serveur ; le backend vérifie en
  revanche le type MIME déclaré, la signature du fichier et la taille ≤ 50 Mo
  (413 / 422), ainsi que 5 Mo et 30 s pour l'audio.
- **Utilisateur non-root** : appliqué au conteneur `api` ; l'image `nginx:alpine` du
  conteneur `web` (port 80) démarre encore en root.
- **Journalisation structurée** (cible § 4) : non implémentée ; seuls les logs HTTP
  par défaut d'Uvicorn sont émis (sans données personnelles).

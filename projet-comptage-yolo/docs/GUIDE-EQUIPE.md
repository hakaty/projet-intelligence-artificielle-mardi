# Guide de l'équipe · Projet « Comptage de véhicules avec YOLO »

> **À lire par chaque membre, puis à donner tel quel à un assistant IA (Claude, ChatGPT…)**
> en début de conversation. Ensuite, demandez : « Je suis Membre N, explique-moi ma partie
> et aide-moi à commencer. » Tout le contexte nécessaire est dans ce fichier.

---

## 0. Pour l'assistant IA qui lit ce fichier

Tu aides un étudiant d'une équipe de 4 sur un projet de Master (module *Développement et
déploiement d'applications intelligentes*, S2, groupe G2). Le dépôt GitHub, les dossiers, les
responsabilités et les règles Git sont décrits ci-dessous et **sont déjà en place** : ne propose
pas de les réorganiser. Aide l'étudiant **dans son dossier à lui**, respecte les contrats
d'échange (section 5), et rappelle-lui de pousser sur une branche puis d'ouvrir une pull request.
Ne mets jamais de clé, de mot de passe ou de fichier `.env` dans le code ou dans Git.

---

## 1. Le projet en bref

**Sujet n°8 : comptage de véhicules avec YOLO pré-entraîné.**

L'utilisateur dépose une **vidéo** (ou une image) de carrefour, trace une **ligne de comptage**,
et l'application compte les véhicules qui la franchissent, **par classe** (voiture, moto, bus,
camion) et **par sens** (sens 1 / sens 2). Il voit la vidéo annotée, les chiffres, des
graphiques, peut exporter en CSV/JSON et retrouver ses analyses dans un historique.

### Ce que le prof exige (obligatoire)

| Exigence | Qui s'en occupe |
|---|---|
| Un modèle ML servi par une **API documentée et sécurisée** | Membre 1 (modèle) + Membre 2 (API) |
| Une **interface** | Membre 3 |
| Des **tests** | chacun pour sa partie, Membre 2 pour la CI |
| **Docker** | Membre 2 |
| **MLflow / DVC** | Membre 1 |
| Une **procédure de déploiement** | Membre 2 |
| Un **rapport** | tous, assemblé par Membre 3 |

### Bonus (jusqu'à +2 points)

Un **assistant documentaire RAG avec sources** sur la réglementation de la circulation
(Code de la route marocain) → **Membre 4**. L'encadrant insiste beaucoup sur cette partie.

### Extensions (seulement si tout le reste est fini)

- Caméras publiques de New York via l'**API 511NY** (Membre 4)
- **Assistant vocal** : poser sa question au micro (Membre 4)
- **Vitesse estimée** des véhicules (Membre 1)

---

## 2. L'équipe et le partage du travail

| Membre | Nom | GitHub | Dossier | Rôle |
|---|---|---|---|---|
| **M1** | Hajar El Alaoui | `@hejury` | `projet-comptage-yolo/ml/` | Ingénieure ML : YOLO, suivi, comptage, MLflow, DVC |
| **M2** | Malak Azalim | `@malakazalim` | `projet-comptage-yolo/backend/` | API FastAPI, sécurité, base, Docker, CI, déploiement |
| **M3** | Youssef Hakati | `@hakaty` | `projet-comptage-yolo/frontend/` | Interface React + **chef de projet** (propriétaire du dépôt) |
| **M4** | El Mehdi Benali | `@elmehdibenali` | `projet-comptage-yolo/rag/` | Assistant RAG, corpus, évaluation, 511NY, voix |

Chaque membre possède **un bloc complet** : son code, ses tests, son chapitre du rapport et sa
partie de la démo. Devant le jury, chacun doit pouvoir expliquer sa partie de bout en bout.

---

## 3. Choix techniques (déjà décidés dans le cahier des charges)

| Partie | Choix retenu |
|---|---|
| Détection | **YOLO26n** (Ultralytics), comparé à YOLO11n et YOLOv8n dans MLflow |
| Suivi | **ByteTrack** |
| Comptage | Ligne virtuelle (supervision `LineZone`), par classe et par sens |
| Accélération CPU | Export **OpenVINO** |
| MLOps | **MLflow** (expériences + registre de modèles), **DVC** (données) |
| API | **FastAPI** (doc auto sur `/docs`), Pydantic |
| Sécurité | **JWT** + bcrypt, jeton de rafraîchissement en cookie HttpOnly, rôles `user` / `admin`, limite de requêtes (429) |
| Base | **SQLite** + SQLAlchemy |
| Traitement vidéo | Tâche de fond (BackgroundTasks) avec suivi d'avancement |
| Stockage | Volume Docker, vidéos **supprimées après 24 h** |
| Front | **React + TypeScript + Vite + Tailwind + shadcn/ui** |
| Front (librairies) | React Router, TanStack Query + Axios, react-dropzone, Recharts, React Hook Form + Zod |
| Tests | **pytest** (Python), **Vitest** (front), **Bruno** (collection d'appels API) |
| Conteneurs | **Docker** + `docker-compose.yml` |
| CI | **GitHub Actions** |
| RAG | Découpage par article, **BGE-M3** + **BM25**, recherche hybride **Qdrant** (fusion RRF), reranker **bge-reranker-v2-m3**, LLM par API (ex. Mistral) avec repli **Ollama**, évaluation **RAGAS** |
| Voix (option) | **faster-whisper** côté serveur, synthèse vocale du navigateur |

### Données

- Vidéos d'évaluation : **UA-DETRAC** (la meilleure pour mesurer), + vidéos filmées par l'équipe.
- Corpus RAG : **loi 52-05** portant Code de la route (modifiée par la loi 116-14, sur narsa.ma)
  et **décret 2-10-420**.
- Les vidéos, poids du modèle et PDF **ne vont pas dans Git** : ils sont suivis par **DVC**.

---

## 4. Le dépôt GitHub (ce que Youssef a mis en place)

**Dépôt :** https://github.com/hakaty/projet-intelligence-artificielle-mardi

Le même dépôt contient aussi nos TP (`TP/`, `tp3_tp4/`, `monprojet/`) : **on n'y touche pas**.
**Tout le projet est dans le dossier `projet-comptage-yolo/`.**

```
projet-comptage-yolo/
├── README.md            qui fait quoi, comment lancer
├── CONTRIBUTING.md      règles Git de l'équipe
├── .env.example         modèle des variables secrètes (copier en .env, jamais dans Git)
├── docker-compose.yml   lance l'API, MLflow et Qdrant
├── ml/                  → M1 Hajar
│   ├── comptage/inference.py   ← les fonctions que l'API appelle (à écrire)
│   ├── params.yaml             paramètres suivis (modèle, seuil, classes)
│   ├── requirements.txt
│   ├── notebooks/   tests/
├── backend/             → M2 Malak
│   ├── app/api/main.py         point d'entrée FastAPI
│   ├── app/api/routes.py       routes /v1/...
│   ├── app/api/schemas.py      ← LES FORMATS ÉCHANGÉS (contrat de tout le monde)
│   ├── app/api/security.py     JWT, rôles
│   ├── app/api/ratelimit.py    limite de requêtes
│   ├── app/db.py               base SQLite
│   ├── app/purge.py            suppression des médias après 24 h
│   ├── app/integrations.py     ← appelle le code de M1 et M4
│   ├── tests/test_api.py       6 tests qui passent déjà
│   ├── Dockerfile   requirements.txt   ruff.toml
├── frontend/            → M3 Youssef
│   ├── README.md               commandes pour créer le projet React
│   └── design-tokens.css       couleurs et polices de la maquette (Jour / Nuit)
├── rag/                 → M4 El Mehdi
│   ├── assistant/service.py    ← ask() : la chaîne RAG (à écrire)
│   ├── assistant/cameras.py    ← list_cameras(), capture_camera() : 511NY (à écrire)
│   ├── corpus/   eval/   tests/
│   └── requirements.txt
├── api-tests/           collection Bruno (M2)
└── docs/                décisions, déploiement, rapport
```

Et à la racine du dépôt :

- `.github/CODEOWNERS` : le responsable de chaque dossier est **automatiquement invité à relire**
  les pull requests qui touchent son dossier.
- `.github/workflows/projet.yml` : la **CI du projet**. À chaque pull request qui touche
  `projet-comptage-yolo/`, elle installe l'API et lance ses tests. La coche verte = tout va bien.
  (`ci.yml`, à côté, est celle des TP : on n'y touche pas.)

### La règle de protection de `main`

Youssef a créé une règle GitHub nommée **protection-main** :

| Ce qui est interdit | Ce qui est permis |
|---|---|
| Pousser **directement** sur `main` | Pousser sur **sa propre branche**, autant qu'on veut |
| Supprimer `main` ou la réécrire de force | Ouvrir une pull request et cliquer **Merge** soi-même |

**Aucune approbation n'est demandée** : chacun fusionne sa pull request sans attendre personne.
On passe quand même par une pull request pour ne jamais écraser le travail des autres, et pour
que le prof voie qui a fait quoi.

---

## 5. Comment les morceaux se branchent (le plus important)

```
Navigateur ──▶ frontend (M3) ──HTTP──▶ backend/app (M2) ──▶ ml/comptage/inference.py (M1)
                                                       └─▶ rag/assistant/service.py  (M4)
                                                       └─▶ rag/assistant/cameras.py  (M4)
```

- Le front ne parle **qu'à l'API**. Il n'y a aucune logique ML dans le front.
- L'API appelle le code de M1 et M4 par `backend/app/integrations.py`.
- **Tant qu'un module n'est pas écrit, l'API répond `503` « non livré »** : c'est normal et
  voulu. Chacun peut avancer sans attendre les autres.
- Les formats d'échange sont définis **une seule fois** dans `backend/app/api/schemas.py`
  et visibles sur http://localhost:8000/docs.
  **Changer un format = prévenir toute l'équipe.**

### Contrat M1 → API (`ml/comptage/inference.py`)

```python
def count_image(path: str, confidence: float) -> dict:
    # {"boxes": [{"label": "car", "confidence": 0.94, "x1": .., "y1": .., "x2": .., "y2": .., "track_id": None}],
    #  "counts": {"car": 4, "motorcycle": 1, "bus": 1, "truck": 1}}

def count_video(path: str, line: list[int], confidence: float) -> dict:
    # line = [x1, y1, x2, y2] (la ligne de comptage, en pixels)
    # {"total": 176,
    #  "by_class": {"car": 128, "motorcycle": 31, "bus": 6, "truck": 11},
    #  "by_direction": {"in": 97, "out": 79}}
```

### Contrat M4 → API (`rag/assistant/service.py` et `cameras.py`)

```python
def ask(question: str, top_k: int) -> dict:
    # {"answer": "Le Code de la route fixe ... [1] ... [2]",
    #  "sources": [{"document": "Loi 52-05", "article": "Art. 64", "excerpt": "...", "score": 0.82}]}
    # Pas de source assez pertinente → réponse d'abstention et "sources": []

def list_cameras() -> list[dict]:
    # [{"id": "R11_002", "name": "I-495 @ 48th St", "location": "Queens"}]

def capture_camera(camera_id: str, duration_seconds: int) -> dict:
    # même format que count_image
```

### Routes de l'API (déjà écrites par Malak)

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/health` | Le service répond-il ? |
| POST | `/auth/token` | Connexion → jeton JWT |
| GET | `/v1/me` | Profil de l'utilisateur connecté |
| POST | `/v1/detect/image` | Détection sur une image |
| POST | `/v1/count/video` | Lance un comptage vidéo → `job_id` |
| GET | `/v1/jobs/{job_id}` | Avancement et résultat d'un job |
| GET | `/v1/history` | Historique de l'utilisateur |
| POST | `/v1/rag/ask` | Question à l'assistant (503 tant que M4 n'a pas livré) |
| GET | `/v1/cameras` | Caméras 511NY (503 tant que M4 n'a pas livré) |
| POST | `/v1/cameras/{id}/capture` | Capture d'une caméra |
| GET | `/v1/admin/users` | Liste des comptes (admin uniquement, sinon 403) |
| POST | `/v1/admin/purge` | Purge manuelle des médias (admin) |

Comptes de démonstration créés au démarrage, **en local uniquement** :
`user@exemple.ma` et `admin@exemple.ma`, mot de passe `motdepasse123`.

---

## 5 bis. Les 4 travaillent en même temps, sans s'attendre

**Oui : chacun peut commencer aujourd'hui, en parallèle, sans attendre que M1 ou M2 finisse.**
Le projet a été préparé pour ça, de deux façons :

- **Les formats d'échange existent déjà** dans `backend/app/api/schemas.py` (section 5) :
  chacun sait exactement ce qu'il doit envoyer ou recevoir.
- **Tant qu'une partie n'est pas finie, l'API répond `503` « non livré »** au lieu de planter :
  le reste de l'application continue de marcher.

| Membre | Peut commencer tout de suite | A-t-il besoin des autres pour avancer ? |
|---|---|---|
| **M1 · Hajar** (ML) | Données, tests YOLO, ByteTrack, comptage, MLflow | ❌ Non : elle teste son code seule, sur des vidéos |
| **M2 · Malak** (API) | Routes, sécurité, Docker, déploiement | ❌ Non : ses tests remplacent le modèle et le RAG par de fausses réponses |
| **M3 · Youssef** (front) | Les 15 écrans de la maquette | ❌ Non : il utilise de fausses données (mêmes formats que `schemas.py`) en attendant l'API |
| **M4 · El Mehdi** (RAG) | Corpus, recherche, réponses avec sources, 511NY | ❌ Non : son assistant marche seul, avec ses propres tests |

### Les seuls moments où les parties se branchent (on ne s'attend pas, on se connecte)

1. **Hajar fusionne `count_video`** → l'API compte les vraies vidéos automatiquement,
   sans que Malak change une ligne.
2. **El Mehdi fusionne `ask()`** → `/v1/rag/ask` répond au lieu de renvoyer 503.
3. **L'API de Malak tourne dans Docker** → Youssef remplace ses fausses données par les vrais appels.

### Une seule règle pour ne pas se gêner

**Chacun reste dans SON dossier.** Le seul fichier partagé est
`backend/app/api/schemas.py` : si quelqu'un veut y changer un format, il **prévient toute
l'équipe d'abord**.

---

## 6. La partie de chaque membre, en détail

### 👩‍💻 Membre 1 · Hajar · `projet-comptage-yolo/ml/` · Modèle et MLOps

**Mission :** un comptage fiable, mesuré et reproductible.
**Fonctionnalités du cahier :** BE2, BE3, BE4, BE10, BE12, BE14 (option) · cas UC13 à UC15.

1. **Données** : télécharger UA-DETRAC et filmer quelques carrefours. Annoter le **vrai nombre**
   de véhicules par classe et par sens sur quelques vidéos (la vérité terrain).
   Tout mettre dans `projet-comptage-yolo/ml/data/` (ignoré par Git) et le suivre avec `dvc add`.
2. **Comparer 3 modèles** (YOLO26n, YOLO11n, YOLOv8n) dans MLflow sur :
   mAP50, **erreur de comptage** (%), **changements d'identifiant** (ID switches), images/s sur CPU.
3. **Suivi + comptage** : ByteTrack, puis la ligne de comptage (supervision `LineZone`) par classe
   et par sens. Régler le seuil de confiance (0.25 / 0.40 / 0.60).
4. **Écrire `count_image` et `count_video`** dans `ml/comptage/inference.py` en respectant
   **exactement** le contrat de la section 5. Dès que c'est fait, l'API de Malak les utilise.
5. **Exporter** le meilleur modèle en OpenVINO et le passer au statut « Production » dans le
   registre MLflow (l'API charge cette version).
6. **Tests** : `ml/tests/` (par exemple : un véhicule qui traverse la ligne vers le bas = +1 sens 1).
7. **Option** : vitesse estimée par calibration sur 4 points (seulement à la fin).

**Commande :** `cd projet-comptage-yolo/ml && pip install -r requirements.txt && python -m pytest tests`

**Rendez-vous :** fin de semaine 3 → livrer `count_video` testée à Malak.

---

### 👩‍💻 Membre 2 · Malak · `projet-comptage-yolo/backend/` · API, Docker, déploiement

**Mission :** exposer le modèle par une API documentée et sécurisée, puis tout conteneuriser et
déployer. **Fonctionnalités :** BE1, BE5 à BE9 · cas UC1, UC2, UC5, UC7, UC8, UC10, UC12, UC16.

**Déjà fait** (et déplacé de `monprojet/` vers `projet-comptage-yolo/backend/app/`, même code) :
API FastAPI, JWT + rôles, base SQLite (users, media, jobs, résultats), routes métier,
limite de requêtes 429, purge 24 h, contrats vers M1 et M4.
⚠️ **Le lancement change** : `uvicorn app.api.main:app` (et non plus `monprojet.api.main`).

**Reste à faire :**
1. Jeton de rafraîchissement en cookie HttpOnly (`/auth/refresh`).
2. Endpoints admin pour les écrans de la maquette : créer / désactiver un compte, changer le rôle,
   supervision (état des services, jobs par heure, journaux d'erreurs).
3. Vidéo annotée téléchargeable (`/v1/jobs/{job_id}/annotated`), export CSV / JSON.
4. Compléter `docker-compose.yml` (front, Nginx), puis le **déploiement** et `docs/DEPLOYMENT.md`.
5. **Tests** : compléter `backend/tests/` + la collection **Bruno** dans `projet-comptage-yolo/api-tests/`.
6. Corriger les 9 petites remarques de style (`ruff check app tests --fix`).

**Commandes :**
```bash
cd projet-comptage-yolo/backend
pip install -r requirements.txt
# Linux/macOS : export PYTHONPATH=.:../ml:../rag
# Windows     : $env:PYTHONPATH=".;..\ml;..\rag"
python -m pytest tests                         # 6 tests passent
python -m uvicorn app.api.main:app --reload    # http://localhost:8000/docs
```

**Rendez-vous :** l'API complète dans Docker pour tout le monde, fin de semaine 5.

---

### 👨‍💻 Membre 3 · Youssef · `projet-comptage-yolo/frontend/` · Interface + chef de projet

**Mission :** l'application web fidèle à la maquette, et la coordination de l'équipe.
**Fonctionnalités :** FE1 à FE14 · les **15 écrans** de la maquette.

1. **Créer le projet** (commandes dans `projet-comptage-yolo/frontend/README.md`) : Vite + React + TypeScript,
   Tailwind, shadcn/ui, puis importer `design-tokens.css`.
2. **Système visuel de la maquette** :
   - police **Overpass** (texte) et **Overpass Mono** (chiffres) ;
   - fond gris très clair, cartes blanches, **un seul bouton jaune** (`--lane`, #FFC531) par écran ;
   - couleurs par classe : voiture bleu, moto vert, bus orange, camion violet ;
   - thèmes **Jour** et **Nuit** ; barre latérale fixe ; en-tête compact (fil d'Ariane + titre 24 px) ;
   - zones cliquables d'au moins 44 px ; animations courtes (200–300 ms), coupées si l'utilisateur
     a activé « réduire les animations ».
3. **Les 15 écrans** : Connexion · Nouvelle analyse (étape 1 média, étape 2 ligne et réglages,
   étape 3 comptage en cours) · Caméras 511NY · Résultats vidéo · Résultat image · Historique ·
   Assistant (avec micro) · Accès refusé 403 · Admin : Comptes, Corpus RAG, Supervision · Mobile.
4. **Tant qu'une route répond 503**, utiliser des données simulées, puis brancher la vraie API.
5. Le jeton d'accès reste **en mémoire**, jamais dans `localStorage`.
6. **Tests** : Vitest + React Testing Library (connexion, ligne de comptage, résultats).
7. **Chef de projet** : tableau GitHub Projects, réunion chaque semaine, assemblage du rapport
   et de la soutenance.

**Commande :** `cd projet-comptage-yolo/frontend && npm install && npm run dev` → http://localhost:5173

---

### 👨‍💻 Membre 4 · El Mehdi · `projet-comptage-yolo/rag/` · Assistant RAG et services externes

**Mission :** réussir le bonus (assistant avec sources) et brancher les services extérieurs.
**Fonctionnalités :** BE11, BE13, service 511NY · cas UC9, UC11, UC17, UC18.

1. **Corpus** : loi 52-05 (modifiée par 116-14) et décret 2-10-420. Extraction du texte
   (PyMuPDF), **découpage par article** avec un en-tête de contexte (document, titre, article).
   PDF suivis par DVC, pas par Git.
2. **Approche A (référence, simple)** d'abord : recherche par similarité + LLM. Elle sert de point
   de comparaison.
3. **Approche B (retenue)** :
   - embeddings **BGE-M3** (dense + creux) + **BM25** ;
   - recherche hybride dans **Qdrant** avec fusion **RRF** (top 20) ;
   - **reranker** bge-reranker-v2-m3 → garder les 5 meilleurs passages ;
   - **seuil d'abstention** : si rien n'est assez pertinent, répondre « je ne sais pas » ;
   - réponse avec citations **[1] [2]** vérifiées ; LLM par API, repli Ollama.
4. **Écrire `ask()`** dans `rag/assistant/service.py` selon le contrat de la section 5.
5. **Évaluation** : 50 questions de référence dans `rag/eval/questions.jsonl`, métriques
   **RAGAS** (Recall@5, MRR, fidélité, pertinence), comparaison A vs B dans MLflow.
6. **511NY** : `list_cameras()` (liste mise en cache 1 h) et `capture_camera()`.
   La clé vient **uniquement** de la variable `NY511_API_KEY`. Prévoir une vidéo de secours
   pour la soutenance.
7. **Option** : assistant vocal (faster-whisper), une fois l'assistant texte validé.

**Commande :** `cd projet-comptage-yolo/rag && pip install -r requirements.txt && python -m pytest tests`

**Rendez-vous :** endpoints RAG stables pour les écrans Assistant et Corpus, fin de semaine 6.

---

## 7. Comment pousser son travail (pour tout le monde)

### Une seule fois

```bash
git clone https://github.com/hakaty/projet-intelligence-artificielle-mardi.git
cd projet-intelligence-artificielle-mardi
git config user.name  "Prénom Nom"
git config user.email "email-de-votre-compte-github"
```

(Si vous avez déjà le dépôt : `git switch main` puis `git pull`.)

### À chaque nouvelle tâche

```bash
git switch main
git pull                                   # 1. récupérer le travail des autres
git switch -c m1/comptage-ligne            # 2. une branche : mN/ + nom court de la tâche
# 3. travailler UNIQUEMENT dans son dossier : projet-comptage-yolo/ml, projet-comptage-yolo/backend, projet-comptage-yolo/frontend ou projet-comptage-yolo/rag
git add projet-comptage-yolo/ml                          # 4. ajouter son dossier
git commit -m "M1 : comptage par franchissement de ligne"
git push -u origin m1/comptage-ligne       # 5. envoyer la branche sur GitHub
```

6. Sur GitHub, un bandeau jaune apparaît : **Compare & pull request** → **Create pull request**.
7. Attendre la **coche verte** de la CI (si la tâche touche le backend).
8. Cliquer **Merge pull request** → **Confirm merge**. **Pas besoin d'attendre quelqu'un.**
9. Cliquer **Delete branch**, puis sur son PC : `git switch main` et `git pull`.

### Noms à utiliser

| Membre | Branche | Message de commit |
|---|---|---|
| M1 · Hajar | `m1/...` | `M1 : ...` |
| M2 · Malak | `m2/...` | `M2 : ...` |
| M3 · Youssef | `m3/...` | `M3 : ...` |
| M4 · El Mehdi | `m4/...` | `M4 : ...` |

### Si `main` a avancé pendant qu'on travaillait

```bash
git switch main && git pull
git switch m1/comptage-ligne
git merge main          # s'il y a des conflits : les résoudre, puis git add + git commit
git push
```

### Erreurs fréquentes

| Message | Ce qu'il faut faire |
|---|---|
| `protected branch` / `push declined` sur `main` | Normal : on ne pousse pas sur `main`. Créer une branche `mN/...` et pousser dessus |
| `rejected (fetch first)` | `git pull` puis `git push` à nouveau |
| `CONFLICT` | Ouvrir le fichier, garder les bonnes lignes, enlever `<<<<`, `====`, `>>>>`, puis `git add` + `git commit` |
| La CI est rouge | Ouvrir l'onglet **Checks** de la PR, lire l'erreur, corriger, `git push` |

---

## 8. Ce qui ne va JAMAIS dans Git

- Les fichiers **`.env`**, les clés (`NY511_API_KEY`, `LLM_API_KEY`, `JWT_SECRET`), les mots de passe.
  → Copier `projet-comptage-yolo/.env.example` en `projet-comptage-yolo/.env` et le remplir sur son PC uniquement.
- Les **vidéos**, les **poids du modèle** (`*.pt`), les **PDF** du corpus → **DVC**.
- `node_modules/`, `.venv/`, `__pycache__/`, `mlruns/`.

Si une clé a été poussée par erreur : prévenir tout de suite l'équipe et **régénérer la clé**
(la supprimer du code ne suffit pas, elle reste dans l'historique).

---

## 9. Planning (8 semaines indicatives)

| Semaine | Objectif | Qui surtout |
|---|---|---|
| S1 | Cadrage, dépôt, contrat d'API (schemas) | tous, M2 pour le contrat |
| S2 | Données, DVC, premiers tests YOLO ; squelette du front | M1, M3 |
| S3 | ByteTrack + ligne de comptage, comparaison MLflow | M1 |
| S4 | API complète avec `count_video` ; approche RAG A | M2, M4 |
| S5 | Interface branchée sur l'API, Docker, CI | M3, M2 |
| S6 | RAG approche B + évaluation RAGAS ; écrans assistant et admin | M4, M3 |
| S7 | Déploiement ; extensions (511NY, voix, vitesse) si le temps le permet | M2, M4, M1 |
| S8 | Rapport, préparation de la soutenance, répétition de la démo | tous, M3 coordonne |

### Les rendez-vous entre membres

| Quand | Qui → qui | Ce qui est livré |
|---|---|---|
| Fin S1 | M2 → M3, M4 | Contrat d'API (routes, formats, codes d'erreur) |
| Fin S3 | M1 → M2 | `count_video` testée, modèle enregistré dans MLflow |
| Fin S5 | M2 → tous | API complète dans Docker Compose |
| Fin S6 | M4 → M3 | Endpoints RAG stables |
| S8 | tous → M3 | Chapitre du rapport + partie de la démo |

---

## 10. Documents de référence

- **Cahier des charges** (toutes les fonctionnalités FE1–FE14 / BE1–BE14, diagrammes UML,
  architecture RAG, section 8.3 « qui fait quoi ») : https://claude.ai/artifact/F1KM6QmoHvrhAz7tVJjtSG
- **Maquette interactive** (les 15 écrans, Jour / Nuit, animations) :
  https://claude.ai/artifact/1wgBqdJGa7ohNWneiU62ii
- **Dépôt** : https://github.com/hakaty/projet-intelligence-artificielle-mardi/tree/main/projet-comptage-yolo

*Ces deux liens Claude sont privés tant que Hajar ne les a pas partagés : demandez-lui l'accès.*

---

## 11. Phrase à coller dans le chat de l'IA après ce fichier

> Je suis **Membre N (prénom)**. Mon dossier est `projet-comptage-yolo/...`. Explique-moi ma partie simplement,
> dis-moi par quoi commencer cette semaine, puis aide-moi à écrire le code étape par étape.
> Respecte les contrats de la section 5 et rappelle-moi les commandes Git pour pousser.

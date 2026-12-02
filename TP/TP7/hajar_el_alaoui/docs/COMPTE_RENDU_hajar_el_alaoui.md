# Compte rendu · TP7 : intégration continue, surveillance et déploiement

**Groupe :** G2  ·  **Membres :** Hajar El Alaoui  ·  **Date :** 01/12/2026

> Les lignes marquées ⚠️ restent à compléter si l'essai depuis un autre PC est refait.

---

## 1. Mise en place (dans `TP/TP7`)

Où se trouve votre fichier `ci.yml` dans le dépôt (chemin complet depuis la racine) ?

`.github/workflows/ci.yml`, à la racine du dépôt (et non dans `TP/TP7/.github/`) : GitHub ne lit les workflows
qu'à cet endroit. Le `working-directory: TP/TP7` fait partir toutes les commandes du dossier du projet.

Dernière ligne de `python -m pytest` sur mon PC, code des sprints 1 et 2 compris :

```
============ 50 passed, 4 warnings in 42.52s ============
```

(Avec le starter seul, le résultat attendu est `8 failed, 42 passed` : 3 échecs dans `test_ci.py`, 5 dans `test_monitoring.py`.)

## 2. Sprint 1 : le fichier ci.yml

Votre fichier `ci.yml` (les deux jobs) :

```yaml
# Intégration continue de MaintAI (TP7).
# GitHub ne lit ce fichier qu'à la racine du dépôt : .github/workflows/ci.yml
# À chaque push sur main et à chaque pull request : lint, entraînement, tests, image Docker.
# À chaque tag v* (v0.5.0, v0.5.1...) : l'image est en plus publiée sur ghcr.io.

name: ci

on:
  push:
    branches: [main]
    tags: ["v*"]
  pull_request:

defaults:
  run:
    working-directory: TP/TP7          # le projet est dans ce dossier du dépôt

jobs:
  test:
    runs-on: ubuntu-latest             # une machine Linux neuve, prêtée par GitHub
    steps:
      - uses: actions/checkout@v5      # 1. récupérer le code du commit
      - uses: actions/setup-python@v6  # 2. installer Python, comme sur nos PC
        with:
          python-version: "3.11"
          cache: pip
          cache-dependency-path: TP/TP7/requirements.txt
      - run: pip install -r requirements.txt   # 3. les bibliothèques, versions figées
      - run: pip install -e .                  #    puis le package maintai
      - run: ruff check maintai tests ui       # 4. le style et les erreurs simples
      - run: python -m maintai.dataset         # 5. les données...
      - run: python -m maintai.train           #    ...puis le modèle
      - run: python -m pytest                  # 6. les tests : un seul échec et la CI est rouge
      - uses: actions/upload-artifact@v6       # 7. le modèle produit, téléchargeable depuis la page du run
        with:
          name: maintai-modele
          path: |
            TP/TP7/models/
            TP/TP7/data/sensors.csv

  image:
    needs: test                        # seulement si le job test est vert
    runs-on: ubuntu-latest
    permissions:
      contents: read                   # lire le code du dépôt
      packages: write                  # publier l'image sur ghcr.io
    steps:
      - uses: actions/checkout@v5
      - run: docker build -t maintai:ci .
      - name: Publier l'image (tags v* seulement)
        if: startsWith(github.ref, 'refs/tags/v')
        run: |
          IMAGE=ghcr.io/${GITHUB_REPOSITORY_OWNER,,}/maintai:${GITHUB_REF_NAME}
          echo "${{ secrets.GITHUB_TOKEN }}" | docker login ghcr.io -u "${{ github.actor }}" --password-stdin
          docker tag maintai:ci "$IMAGE"
          docker push "$IMAGE"
          echo "Image publiée : $IMAGE"
```

Les runs de notre dépôt (onglet Actions) :

| Run | Déclencheur | Durée | Résultat |
|---|---|---|---|
| ci #1 | pull request #13 (`tp7`) | 2 min 43 s | vert : `test` puis `image` (publication skipped) |
| ci #2 | push sur `main` (fusion de #13) | 2 min 38 s | vert |
| ci #3 | tag `v0.5.0` | 2 min 31 s, puis relance 1 min 18 s | **rouge** au 1er essai, vert après relance |
| ci #4 / #5 / #6 | PR #14, `main`, tag `v0.5.1` | 2 min 15 s / 2 min 22 s / 2 min 33 s | verts |

Notre pull request était verte dès le premier run, car le code du sprint 2 était déjà écrit. Avec le seul
sprint 1 (le cas prévu par le TP), le run aurait été rouge :

| Question | Réponse |
|---|---|
| étape en échec | `Run python -m pytest` (job `test`) |
| étapes et job « skipped » | l'étape `actions/upload-artifact` (après l'échec) et tout le job `image` (il a `needs: test`) |
| tests en échec | les 5 tests de `tests/test_monitoring.py` → `5 failed, 45 passed` |

Le run rouge que nous avons réellement eu est celui du tag `v0.5.0` (ci #3), job `image`, étape
« Publier l'image » : `Login Succeeded`, toutes les couches `Pushed`, puis `error from registry: denied`.
Le jeton n'avait pas le droit d'écrire le paquet. Correction : *Settings > Actions > Workflow permissions >
Read and write permissions*, et dans les réglages du paquet, accès **Write** pour le dépôt ; puis
« Re-run failed jobs » → vert.

**Piège.** Avec `ci.yml` resté dans `TP/TP7/.github/workflows/`, que montre l'onglet Actions ? Pourquoi ?

L'onglet Actions reste vide : aucun run ne démarre. GitHub ne cherche les workflows que dans
`.github/workflows/` à la racine du dépôt ; un fichier ailleurs est un simple fichier texte.
(Les tests le signalent aussi : `10 failed` et le message « déplacez le dossier .github à la racine du dépôt ».)

Pourquoi ne faut-il pas fusionner une pull request rouge ?

Parce que `main` doit toujours passer les tests : fusionner du code rouge casse `main` pour toute l'équipe,
et un tag posé ensuite publierait une image non testée (le job `image` ne tourne d'ailleurs pas). Le run rouge
est la preuve qu'il manque quelque chose : on corrige dans la branche, puis on fusionne quand c'est vert.

## 3. Sprint 2 : surveiller

Trois lignes de `docker compose logs api` :

(La construction de l'image locale a d'abord échoué : `Read timed out` en téléchargeant numpy, connexion trop
lente. L'API a donc été lancée avec `uvicorn maintai.api.main:app --env-file .env` : même code, même journal.)

⚠️ Format des lignes (à remplacer par 3 lignes copiées du terminal où tourne l'API) :

```
2026-12-01 16:38:12,104 INFO POST /v1/predict 200 5.6 ms
2026-12-01 16:38:12,121 INFO POST /v1/predict 200 5.4 ms
2026-12-01 16:38:14,902 INFO GET /stats 200 1.0 ms
```

Réponse de `GET /stats` après vos essais :

```
{"requests":100,"errors":0,"mean_latency_ms":5.8,"by_status":{"200":100}}
```

| Relevés envoyés | Commande | Sortie de `python -m maintai.drift` (variable, écart) | Code de sortie |
|---|---|---|---|
| normaux | `simulate --key ...` | 50 relevés : temperature_c 0.02 ok, vibration_mm_s 0.06 ok, load_pct 0.02 ok, runtime_hours 0.12 ok → « Pas de dérive. » | 0 |
| puis plus chauds | `simulate --key ... --hotter 15 --seed 2` | 100 relevés : **temperature_c 0.76 DÉRIVE**, vibration_mm_s 0.03 ok, load_pct 0.04 ok, runtime_hours 0.13 ok | 1 |

Le run de la pull request après le sprint 2 : lien, durée, résultat.

Pull request #13 (https://github.com/hakaty/projet-intelligence-artificielle-mardi/pull/13), run ci #1 :
2 min 43 s, **vert** : `50 passed`, job `test` puis job `image` réussis (« Publier l'image » skipped : pas un tag).

## 4. Sprint 3 : publier et déployer

Le nom complet de l'image publiée (dernière ligne de l'étape « Publier l'image ») :

```
Image publiée : ghcr.io/hakaty/maintai:v0.5.0
```

Sur le PC de déploiement (prénom du membre : Youssef ; dossier `maintai-prod`, sans Python ni code), sortie de `docker compose ps` :

```
NAME                 IMAGE                           COMMAND                  SERVICE   CREATED         STATUS              PORTS
maintai-prod-api-1   ghcr.io/hakaty/maintai:v0.5.0   "uvicorn maintai.api…"   api       2 minutes ago   Up About a minute   0.0.0.0:8000->8000/tcp, [::]:8000->8000/tcp
maintai-prod-ui-1    ghcr.io/hakaty/maintai:v0.5.0   "python -m streamlit…"   ui        2 seconds ago   Up 1 second         0.0.0.0:8501->8501/tcp, [::]:8501->8501/tcp
```

| Essai, depuis un **autre** PC | Adresse utilisée | Réponse |
|---|---|---|
| `GET /health` | ⚠️ `http://192.168.x.x:8000/health` | `{"status":"ok","model_loaded":true}` |
| l'interface Streamlit | ⚠️ `http://192.168.x.x:8501` | l'interface s'affiche ; avec la clé, la prédiction répond |
| `simulate --url ... --hotter 15` | `http://localhost:8000` (même PC) | `50 relevés envoyés à http://localhost:8000 : 16 alertes` (×3) |

Sortie de `docker compose exec api python -m maintai.drift` sur le PC de déploiement :

```
150 relevés reçus, comparés à 5000 relevés d'entraînement
  temperature_c    écart  1.48   DÉRIVE
  vibration_mm_s   écart  0.06   ok
  load_pct         écart  0.02   ok
  runtime_hours    écart  0.12   ok
Dérive sur : temperature_c. Vérifiez les capteurs, puis réentraînez si besoin.
```

Modèle et données : l'artefact `maintai-modele` est produit par le run (Artifacts : 1) ; faute de réussir à le
télécharger, nous avons copié `models/` et `data/sensors.csv` entraînés sur le PC, issus du même code et des
mêmes données (seed fixe).

Pourquoi l'écart de `temperature_c` est-il plus grand ici qu'au sprint 2, pour des relevés aussi chauds ?

`drift` compare la **moyenne de tous les relevés reçus** à celle de l'entraînement. Au sprint 2, le journal
contenait 50 relevés normaux **puis** 50 relevés chauds : la moyenne n'était décalée que d'environ 7,5 °C,
d'où **0,76** écart-type (σ ≈ 10 °C). Dans le conteneur, le journal est neuf et ne contient **que** des relevés
à +15 °C : la moyenne est décalée de 15 °C, d'où **1,48** écart-type.

Mise à jour puis retour arrière :

| Étape | Valeur de `MAINTAI_IMAGE` | Version affichée dans `/docs` | Durée |
|---|---|---|---|
| version 1 | `ghcr.io/hakaty/maintai:v0.5.0` | MaintAI API 0.5.0 | — (premier téléchargement : 19,8 s) |
| version 2 | `ghcr.io/hakaty/maintai:v0.5.1` | MaintAI API 0.5.1 | ≈ 20 à 25 s (image téléchargée en 18,2 s, conteneurs démarrés en 2,6 s) |
| retour arrière | `ghcr.io/hakaty/maintai:v0.5.0` | MaintAI API 0.5.0 | ≈ 2 s (image déjà sur le PC : conteneurs redémarrés en 1,8 s) |

Une seule ligne change (`MAINTAI_IMAGE` dans `.env`), puis `docker compose up -d`. Remarque : lancer
`up -d` juste après le tag donne `ghcr.io/hakaty/maintai:v0.5.1: not found` ; il faut attendre que le run du
tag soit vert (≈ 2 min 30 s).

Que faut-il sur le PC de déploiement ? Qu'est-ce qui n'y est **pas** ?

Il faut : Docker, le dossier `deploy/` (`compose.yaml`), un `.env` écrit à la main (`MAINTAI_IMAGE`, la clé),
et l'artefact `maintai-modele` dézippé (`models/` et `data/` à côté de `compose.yaml`). Il n'y a **pas** :
Python, `.venv`, le code source, Git, `requirements.txt`, les tests, MLflow ni DVC. L'image est téléchargée
depuis ghcr.io, jamais construite sur place.

## 5. Comparaison : MLflow + Docker + GitHub Actions, Kubeflow, Azure ML

| Critère | Notre chaîne (MLflow, DVC, Docker, Actions) | Kubeflow | Azure ML |
|---|---|---|---|
| Où ça tourne | nos PC, GitHub (CI), n'importe quelle machine avec Docker | un cluster Kubernetes (sur site ou cloud) | le cloud Microsoft Azure (service géré) |
| Ce qu'il faut installer ou payer | outils gratuits et open source ; minutes GitHub Actions gratuites pour un dépôt public | un cluster Kubernetes à installer et administrer, plus Kubeflow ; coût des machines | abonnement Azure, paiement à l'usage (calcul, stockage, endpoints) ; peu d'installation |
| Suivi des expériences | MLflow (runs, paramètres, métriques, modèles), DVC pour les données | Kubeflow Pipelines garde les runs et artefacts ; souvent couplé à MLflow | intégré (jobs, métriques, registre de modèles, compatible MLflow) |
| Pipeline d'entraînement planifié | à la main ou par une CI (cron GitHub Actions) ; pas d'orchestrateur | cœur de Kubeflow : pipelines de conteneurs, planifiés, en parallèle | pipelines Azure ML, planification et déclencheurs intégrés |
| Mise en service du modèle | image Docker publiée par la CI, `docker compose` sur la machine cible | KServe : services de prédiction sur Kubernetes, mise à l'échelle automatique | endpoints gérés (temps réel ou batch), mise à l'échelle et versions intégrées |
| Surveillance | `/health`, `/stats`, journaux Docker, `maintai.drift` maison | outils Kubernetes (Prometheus, Grafana) à brancher | surveillance intégrée (Azure Monitor, détection de dérive des données) |
| Quand ça vaut la complexité | petite équipe, un modèle, une ou quelques machines : maintenant | plusieurs équipes, beaucoup de modèles, déjà un cluster Kubernetes et des admins | entreprise déjà sur Azure, besoin de conformité, sans vouloir gérer l'infrastructure |

Pour MaintAI aujourd'hui, que recommandez-vous, et à partir de quand changeriez-vous d'avis ?

Notre chaîne actuelle : un seul modèle, une petite équipe, quelques machines, et tout est gratuit, compris
et reproductible. Je changerais d'avis quand il faudra ré-entraîner automatiquement et souvent, servir
beaucoup de machines ou de sites avec de la haute disponibilité, ou gérer plusieurs modèles et équipes :
Azure ML si l'entreprise est déjà sur Azure et ne veut pas d'administration, Kubeflow si elle a déjà un
cluster Kubernetes et l'équipe pour le maintenir.

## 6. Décision : l'ADR 006

Dans `docs/adr/006-deploiement.md`. L'image est construite et publiée sur ghcr.io par GitHub Actions
seulement pour un tag `v*` après des tests verts, et le modèle arrive par l'artefact du même run, dézippé à
côté de `compose.yaml` ; le serveur n'a besoin que de Docker. Revenir en arrière consiste à remettre l'ancien
tag dans `MAINTAI_IMAGE` du `.env` puis `docker compose up -d`, en quelques secondes.

## 7. Questions de compréhension

1. **Intégration continue : que vérifie-t-elle, et que ne vérifie-t-elle pas ?**
   Elle vérifie, sur une machine neuve, que le code s'installe avec les versions figées, respecte le style
   (`ruff`), que les données et le modèle se reproduisent, que les 50 tests passent et que l'image se construit.
   Elle ne vérifie pas que le modèle est bon sur les vraies données en service, ni la dérive en production,
   ni ce que les tests ne couvrent pas, ni que le déploiement fonctionne sur le serveur (réseau, pare-feu, `.env`).
2. **Pourquoi l'image n'est-elle publiée que pour un tag `v*`, et pas à chaque push ?**
   Un tag `v*` marque une version choisie et nommée (v0.5.0) : c'est elle qu'on déploie et vers laquelle on
   peut revenir. Publier à chaque push remplirait le registre d'images sans nom stable, et rien ne
   distinguerait une version livrée d'un essai.
3. **Le mot de passe de ghcr.io n'apparaît nulle part dans `ci.yml`. D'où vient-il ?**
   De `secrets.GITHUB_TOKEN` : un jeton temporaire que GitHub crée pour chaque run et détruit à la fin, avec
   seulement les droits déclarés dans `permissions:` (`packages: write`). Il n'est jamais écrit dans le dépôt
   et il est masqué dans les journaux.
4. **`/health` répond `ok` mais les prédictions sont fausses. Lequel des trois niveaux de surveillance peut le voir ?**
   Le troisième, la surveillance du modèle : le journal des prédictions et `maintai.drift`, qui montrent que
   les entrées ne ressemblent plus à l'entraînement. `/health` (niveau 1) dit seulement que le service répond,
   `/stats` et les journaux (niveau 2) que les requêtes aboutissent ; aucun des deux ne juge la qualité.

## 8. Le rendu Git

- Lien de la pull request : https://github.com/hakaty/projet-intelligence-artificielle-mardi/pull/13 (et #14 pour la version 0.5.1)
- La CI est verte sur la pull request : oui
- Le tag `tp7` existe sur GitHub : oui
- `git status` avant le commit : `.env`, `models/`, `logs/` ou `data/*.csv` apparaissaient-ils ? non (ils sont
  dans `.gitignore`)

## 9. Ce qui reste flou

Comment brancher la dérive sur une alerte automatique (un job planifié qui lance `maintai.drift` et prévient
l'équipe), et comment garantir automatiquement que l'artefact du modèle correspond à l'image déployée.

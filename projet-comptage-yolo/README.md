# Projet · Comptage de véhicules avec YOLO pré-entraîné

> 📄 **Rapport technique (PDF) : [docs/rapport/Rapport_Comptage_YOLO.pdf](docs/rapport/Rapport_Comptage_YOLO.pdf)**

Sujet n°8 du module *Développement et déploiement d'applications intelligentes* (S2, groupe G2).
Une API documentée et sécurisée compte les véhicules d'une vidéo ou d'une image (par classe et
par sens), avec une interface web, des tests, Docker, MLflow/DVC, un déploiement, et en bonus
un assistant réglementaire RAG avec sources.

Les TP restent à leur place (`TP/`, `tp3_tp4/`, `monprojet/`) : **tout le projet est dans ce dossier `projet-comptage-yolo/`**.

## Qui fait quoi

| Dossier | Contenu | Responsable |
|---|---|---|
| `ml/` | YOLO, ByteTrack, ligne de comptage, MLflow, DVC | **Membre 1 · Hajar El Alaoui** (@hejury) |
| `backend/` | API FastAPI, sécurité, base, Docker, CI, déploiement | **Membre 2 · Malak Azalim** (@malakazalim) |
| `frontend/` | Interface React + Tailwind (les 15 écrans de la maquette) | **Membre 3 · Youssef Hakati** (@hakaty), chef de projet |
| `rag/` | Assistant RAG, corpus, évaluation, caméras 511NY, voix | **Membre 4 · El Mehdi Benali** (@elmehdibenali) |
| `api-tests/` | Collection Bruno | Membre 2 |
| `docs/` | Décisions, déploiement, rapport | tous |

Le détail des tâches est dans la section 8.3 du cahier des charges (lien dans `docs/README.md`).

## Comment les morceaux se branchent

```
frontend (M3) ──HTTP──▶ backend/app (M2) ──▶ ml/comptage/inference.py (M1)
                                         └─▶ rag/assistant/service.py, cameras.py (M4)
```

Les formats échangés sont définis une seule fois, dans `backend/app/api/schemas.py`
(visibles sur http://localhost:8000/docs). Tant qu'un module n'est pas livré, l'API répond 503.

## Lancer

```bash
cd projet-comptage-yolo
cp .env.example .env
# une seule fois : télécharger le modèle dans ml/
cd ml && python -c "from ultralytics import YOLO; YOLO('yolo26n.pt')" && cd ..
docker compose up --build        # API sur http://localhost:8000/docs
```

Pour travailler sur une seule partie, suivre le README de son dossier.
Règles de travail en équipe (branches, pull requests) : voir `CONTRIBUTING.md`.

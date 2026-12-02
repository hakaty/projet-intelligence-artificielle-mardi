# ADR 006 : Déployer MaintAI depuis une image publiée par la CI

Date : 01/12/2026 · Auteurs : Hajar El Alaoui (G2)

## Contexte
L'image de la séance 8 n'existait que sur le PC qui l'avait construite, et rien ne garantissait que la
version en service était testée. Le chef de projet veut : une version en service toujours testée, et un
retour à la version précédente en une minute, sur une machine qui n'a ni Python ni le code.

## Options étudiées
1. **Construire sur la machine de déploiement** (`git clone` puis `docker compose up --build`)
   - Gagne : rien à publier, pas de registre.
   - Perd : il faut le code et Git sur le serveur ; l'image construite n'est pas celle qu'a testée la CI ;
     chaque build peut donner des versions différentes ; le retour arrière demande un nouveau build.
2. **Image publiée par la CI sur ghcr.io, modèle en artefact du même run** (retenu)
   - Gagne : l'image n'est publiée qu'après des tests verts, et seulement pour un tag `v*` ; le serveur n'a
     besoin que de Docker, d'un `compose.yaml` et d'un `.env` ; la version en service est une ligne du `.env`
     (`MAINTAI_IMAGE=ghcr.io/hakaty/maintai:v0.5.0`) ; revenir en arrière = changer cette ligne et
     `docker compose up -d` (moins d'une minute, l'ancienne image est déjà en cache).
   - Perd : il faut un registre (paquet public, ou une authentification) ; le modèle (artefact) se télécharge
     à la main et doit correspondre à l'image ; les artefacts GitHub expirent (90 jours par défaut).
3. **Modèle dans l'image** (une seule chose à déployer)
   - Gagne : impossible de mélanger une image et un modèle incompatibles.
   - Perd : chaque ré-entraînement impose une nouvelle image (voir ADR 005) ; image plus lourde.

## Décision
Option 2. L'image `ghcr.io/<compte>/maintai:<tag>` est construite et publiée par GitHub Actions uniquement
pour un tag `v*`, après le job `test`. Le modèle et les données de référence arrivent par l'artefact
`maintai-modele` du même run, dézippés à côté de `deploy/compose.yaml`. La clé reste dans le `.env` du serveur.

## Conséquences
- Facilite : déployer sur n'importe quel PC avec Docker ; savoir exactement quelle version tourne ;
  le retour arrière (une ligne du `.env`) ; la surveillance (`/health`, `/stats`, `logs/`, `maintai.drift`).
- Rend plus difficile : la correspondance image ↔ modèle reste une discipline humaine (prendre l'artefact du
  run du même tag) ; un paquet public expose le code de l'API (pas de secret dedans, voir ADR 005).
- À surveiller : la visibilité du paquet sur ghcr.io ; l'expiration des artefacts ; la dérive
  (`docker compose exec api python -m maintai.drift`) pour décider d'un ré-entraînement.

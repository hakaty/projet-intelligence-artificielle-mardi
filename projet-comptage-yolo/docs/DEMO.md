# Scénario de la soutenance (8 à 10 min)

Démo en direct du projet « Comptage de véhicules avec YOLO pré-entraîné » (G2, sujet n°8).
Équipe : Hajar El Alaoui (M1, ML/MLflow), Malak Azalim (M2, API/Docker/CI), Youssef Hakati
(M3, interface, chef de projet, fil conducteur), El Mehdi Benali (M4, RAG).

## a) Avant la soutenance

### La veille

- [ ] `docker compose up -d --build` depuis `projet-comptage-yolo/` ; attendre que les 4 services
      (`api`, `mlflow`, `qdrant`, `web`) soient démarrés.
- [ ] `GET http://localhost:8000/health` répond OK.
- [ ] Le modèle est présent : `ml/yolo26n.pt` (ou `ml/yolo26n_openvino_model/`) existe.
- [ ] L'index RAG est construit à partir du corpus (`rag/corpus/`) — sinon `/assistant` ne peut
      pas répondre.
- [ ] Les comptes de démonstration existent (`user@exemple.ma`, `admin@exemple.ma` — mot de passe
      dans `DEMO_PASSWORD`, jamais affiché à l'écran).
- [ ] Une vidéo de trafic prête pour l'upload (courte, pour ne pas dépasser le temps de traitement).
- [ ] Captures de secours sous la main : `docs/captures_frontend/f09b/` (16 images, API réelle).

### 30 minutes avant

- [ ] Relancer `docker compose up -d` et revérifier `/health`.
- [ ] Navigateur en zoom 100 %, thème Jour, onglets inutiles fermés.
- [ ] Vérifier que les variables sont remplies **sans afficher le contenu de `.env`** — dire
      seulement « les variables sont remplies », ne jamais ouvrir le fichier à l'écran.
- [ ] Vider l'historique de démonstration si besoin, pour un parcours propre.

## b) Le parcours, étape par étape

| Temps | Écran | Qui présente | Ce qu'on montre |
|---|---|---|---|
| 0:00–0:30 | Connexion (`/connexion`) | Youssef | Connexion avec `user@exemple.ma`, puis déconnexion et reconnexion en `admin@exemple.ma` pour montrer l'apparition du menu Administration |
| 0:30–1:30 | Analyse image (`/analyse`, `/resultats/image/:id`) | Youssef | Dépôt d'une image, détections par classe (couleurs `--car`/`--moto`/`--bus`/`--truck`) |
| 1:30–4:30 | Analyse vidéo (`/analyse/reglages` → `/analyse/:jobId` → `/resultats/:jobId`) | Youssef (interface) + Hajar (modèle) | Réglage de la ligne de comptage (glisser la ligne), lancement, barre de progression (poll `GET /v1/jobs/{job_id}` toutes les 2 s), vidéo annotée avec identifiants stables (ByteTrack), export CSV |
| 4:30–5:00 | Historique (`/historique`) | Youssef | Liste des analyses passées, filtre |
| 5:00–5:30 | Caméras (`/cameras`) | El Mehdi | Montrer le message clair « Service de caméras 511NY indisponible » et expliquer que l'API NY511 est inaccessible depuis le 25/12/2026 — pas un bug, un service externe en panne |
| 5:30–7:00 | Assistant (`/assistant`) | El Mehdi | Une question dans le corpus (réponse avec sources citées), puis une question hors sujet pour montrer l'abstention (seuil réglé, 10/10 abstentions correctes sur les questions hors corpus) |
| 7:00–8:30 | Admin : Comptes, Corpus, Supervision (`/admin/*`) | Malak (API, `/docs`, Docker, CI) | Comptes (création/désactivation, doublon 409), Corpus (ajout, réindexation), Supervision (`/health` et au-delà) |

Répartition : Youssef (M3) mène l'interface et le fil conducteur de bout en bout ; Hajar (M1)
intervient sur le modèle et MLflow ; Malak (M2) sur l'API `/docs`, Docker et la CI ; El Mehdi
(M4) sur le RAG et les caméras.

## c) Plan B pour chaque panne

| Panne | Solution de repli |
|---|---|
| Docker ne démarre pas | Captures `docs/captures_frontend/f09b/` (16 images couvrant tout le parcours) + vidéo de secours (prévue en F11b) |
| L'assistant ne répond pas (clé LLM, index Qdrant non construit) | Montrer `15_Assistant_micro.png` / `16_Assistant_reponse.png`, expliquer la dépendance à `LLM_API_KEY` et à l'index Qdrant |
| La vidéo de comptage met trop longtemps | Avoir une vidéo courte de secours déjà testée ; sinon montrer directement `10_Video_reglages.png` à `12_Video_resultats.png` |
| Pas de réseau (caméras 511NY, LLM) | Rester sur l'image/la vidéo locale et l'historique, qui ne dépendent d'aucun service externe |

## d) Questions probables du jury

**Pourquoi YOLO26n et pas YOLO11n ou YOLOv8n ?**
C'est le modèle qui a la meilleure mAP et la plus faible erreur de comptage détaillée, pour une
vitesse comparable aux deux autres (mesuré sur UA-DETRAC, 200 images, graine 42, 23/12/2026).

**Pourquoi ByteTrack et pas BoT-SORT ?**
La caméra est fixe : reconnaître l'apparence des véhicules apporte peu et ralentit le traitement.

**Comment comptez-vous sur une ligne ?**
ByteTrack donne un identifiant stable à chaque véhicule suivi ; le franchissement de la ligne
virtuelle n'incrémente le compteur qu'une seule fois par identifiant, par classe et par sens.

**Pourquoi un assistant RAG en plus du comptage ?**
C'est le livrable bonus (L10) : répondre aux questions réglementaires avec des sources citées,
plutôt que de laisser un LLM répondre sans preuve — avec abstention si la question sort du corpus
(10/10 abstentions correctes mesurées).

**Comment est sécurisée l'API ?**
JWT signé HS256, mots de passe hashés (bcrypt), rôles vérifiés par dépendance (`require_admin`,
403 si non admin), limitation de débit (`slowapi`) sur les routes sensibles. Le jeton reste en
mémoire côté front, jamais dans `localStorage`/`sessionStorage`/un cookie JS.

**Quelles sont les limites assumées du projet ?**
Pas d'URL publique (déploiement local uniquement, documenté dans `DEPLOYMENT.md`), pas de HTTPS
devant Nginx, pas de remote DVC configuré pour les données versionnées, et l'image `nginx:alpine`
du conteneur `web` démarre encore en root.

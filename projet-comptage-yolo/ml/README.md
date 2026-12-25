# ml/ : modèle, suivi et MLOps (Membre 1, Hajar El Alaoui)

Fonctionnalités du cahier : BE2, BE3, BE4, BE10, BE12, BE14 (option), cas UC13 à UC15.
Toutes les commandes se lancent depuis `projet-comptage-yolo/ml`, avec Python 3.11.

## 1. Installer et vérifier (S1)

```
python -m venv .venv
.venv\Scripts\activate            # Windows
source .venv/bin/activate         # Linux / Mac
pip install -r requirements.txt

python -m scripts.video_demo      # crée une vidéo d'essai
python -m scripts.compter data/videos/demo.mp4
python -m pytest
```

Résultat attendu : `total: 1`, `bus: 1`, et la vidéo `sorties/demo_annotee.mp4`.

## 2. Données (S2)

**UA-DETRAC (mAP)**, format YOLO, licence CC-BY-4.0 :

```
hf download thundarstrom/traffic-vehicle-detection --repo-type dataset --local-dir data/ua_detrac
python -m scripts.preparer_donnees
```

Le script tire 200 images et convertit les classes. L'ordre des classes du `data.yaml` publié est faux :
l'ordre réel a été retrouvé avec `python -m scripts.verifier_classes`. Deux limites à écrire dans le rapport :
UA-DETRAC n'a pas de motos (la mAP porte sur 3 classes), et « van » est compté comme voiture.

**Vidéos (erreur de comptage)** : 3 à 5 vidéos, caméra fixe, dans `data/videos/`. Pour chacune :

1. `python -m scripts.grille data/videos/ma_video.mp4`, puis lire les coordonnées sur l'image.
2. Écrire la ligne dans `params.yaml`, section `lignes`.
3. Regarder la vidéo, compter à la main, remplir `data/comptages_manuels.csv`
   (classes : voiture, moto, bus, camion).
4. Retirer `demo.mp4` du CSV : elle sert seulement à vérifier l'installation.

Compter **avant** de regarder le résultat du modèle, sinon on est influencé.

| Ligne tracée | sens_1 | sens_2 |
|---|---|---|
| de gauche à droite | vers le bas | vers le haut |
| de haut en bas | vers la gauche | vers la droite |

**Changements d'identifiant** : il faut un extrait annoté image par image, avec un numéro par
véhicule. Annoter 10 à 20 s dans CVAT, exporter en « MOT 1.1 », puis copier `gt/gt.txt` vers
`data/mot/ma_video.txt` (même nom que la vidéo). L'extrait doit couvrir toute la vidéo : le plus
simple est de couper une petite vidéo à part. Sans ce fichier, la mesure est ignorée.

**DVC** (dans le dépôt Git de l'équipe) :

```
dvc init --subdir
dvc add data/videos data/ua_detrac
dvc remote add -d stockage CHEMIN_DU_DOSSIER_PARTAGE
dvc push
```

## 3. Comparer les modèles (S3)

```
dvc repro                         # ou : python -m scripts.evaluer
mlflow ui --backend-store-uri sqlite:///mlflow.db
```

Ouvrir http://127.0.0.1:5000 et comparer les trois essais.

| Métrique | Cible du cahier |
|---|---|
| `map50` | ≥ 0,70 |
| `erreur_comptage_max_pct` | ≤ 10 % par vidéo |
| `images_par_seconde` | ≥ 5 (vidéo 720p, CPU) |

`erreur_detaillee_moy_pct` compare classe par classe et sens par sens : elle révèle les erreurs
qui se compensent dans le total.

**Régler**, un seul changement à la fois, puis relancer :

| Problème | À essayer |
|---|---|
| Véhicules oubliés | baisser `seuil` (0,20), monter `imgsz` (960, plus lent) |
| Faux véhicules | monter `seuil` (0,35 à 0,40) |
| Même véhicule compté deux fois | monter `track_buffer` (60), déplacer la ligne loin des zones cachées |
| Trop lent | `saut: 2` |

## 4. Mettre en production

```
python -m scripts.promouvoir yolo26n.pt
python -m scripts.evaluer --modeles yolo26n_openvino_model
```

La première commande exporte en OpenVINO et enregistre le modèle dans MLflow. La deuxième vérifie
que l'export garde la même qualité. MLflow a remplacé les anciens « stages » par des alias :
« Production » est donc ici l'alias `production`.

## Option BE14 : vitesse estimée

À faire seulement quand le comptage est bon. Dans `params.yaml`, section `zones_vitesse`, donner les
4 coins d'un rectangle de la route et ses dimensions réelles en mètres. `scripts.compter` ajoute
alors `vitesse_kmh` à chaque passage. La caméra doit être fixe et la route plate dans la zone.
La précision dépend surtout des distances : les mesurer sur place ou sur une vue aérienne, et
vérifier avec un véhicule dont la vitesse est connue. C'est une estimation, sans valeur légale.

## 5. Contrat avec l'API (Membre 2)

`comptage/inference.py` contient `count_image` et `count_video`, au format de
`backend/app/api/schemas.py`. À savoir :

- `line` est en pixels de la vidéo **d'origine**, pas de l'affichage dans le navigateur.
- Ligne tracée de gauche à droite : `in` = vers le bas (sens 1), `out` = vers le haut (sens 2).
- `ValueError` : fichier illisible ou réglage invalide (à renvoyer en 422).
- Le modèle vient de l'alias `production` de MLflow (`MLFLOW_TRACKING_URI`). Si MLflow ne répond
  pas : `MODELE_LOCAL`, puis `ml/yolo26n_openvino_model`, puis `yolo26n.pt`.
- Utiliser dans l'API le même `confidence` que `seuil` dans `params.yaml` : les mesures du rapport en dépendent.
- L'image Docker de l'API doit aussi installer `ml/requirements.txt`, sinon l'API répond 503.

`count_video` renvoie aussi les champs optionnels de `docs/integration-front.md` (Résultats) :
`by_class_direction`, `passages`, `duration_s`, `processing_s`, et `speed_kmh` si `speed_zone` est
donné. Paramètres optionnels : `annotated_path` (où écrire la vidéo annotée ; l'API construit
`annotated_video_url`) et `on_progress` (avancement du job, de 0 à 1).

# Modèle de détection, comptage et MLOps

*Trame du chapitre du Membre 1. Remplacer chaque [ … ] par vos mesures, puis remettre à Membre 3 en S8.*

## 1. Données

| Source | Usage | Quantité | Date de téléchargement |
|---|---|---|---|
| UA-DETRAC, version YOLO (Hugging Face, CC-BY-4.0) | mAP | 200 images tirées au hasard parmi 971, graine 42 | 23/12/2026 |
| Vidéos à caméra fixe, Pexels [ liens ] | erreur de comptage | 5 vidéos, 93 véhicules, environ 1 min 40 | 23/12/2026 |
| Extrait annoté dans CVAT | changements d'identifiant | [ … ] s | [ … ] |

Les véhicules des vidéos sont comptés à la main avant de lancer le modèle, pour ne pas être influencé
par son résultat. Les données sont versionnées avec DVC.

Limites : UA-DETRAC ne contient pas de motos, donc la mAP porte sur trois classes. La classe « van »
n'existe pas dans COCO ; elle est comptée comme voiture.

Vérification des annotations : le fichier `data.yaml` publié annonce l'ordre car, bus, truck, van, mais
une première mAP anormalement basse (0,08) nous a alertés. En comparant les annotations avec les
détections de YOLO11n sur 100 images, nous avons retrouvé l'ordre réel : 0 autres (surtout des
camions), 1 voiture, 2 van, 3 bus. La classe « autres » est évaluée comme camion ; elle est rare, donc
sa mAP est peu précise.

## 2. Méthode de comptage

1. **Détection** : YOLO pré-entraîné sur COCO, limité aux classes voiture, moto, bus et camion.
2. **Suivi** : ByteTrack donne un identifiant à chaque véhicule. Il utilise aussi les détections
   faibles, ce qui aide à garder un véhicule en partie caché.
3. **Franchissement** : un véhicule est compté quand le centre de sa boîte passe la ligne. Le sens
   est donné par le côté d'où il vient.
4. **Une seule fois** : un identifiant déjà compté ne l'est plus, même s'il fait demi-tour.
5. **Classe** : on retient la classe la plus fréquente sur tout le trajet, car le modèle hésite
   parfois entre voiture et camion d'une image à l'autre.

## 3. Comparaison des modèles

Machine : Intel Core i5-1135G7, sans carte graphique. Réglages : seuil 0,25, image 640 px, saut 1.

| Modèle | mAP@0.5 | Erreur totale (moyenne / max) | Erreur détaillée (moyenne) | Changements d'identifiant | Images/s |
|---|---|---|---|---|---|
| **YOLO26n** | 0,644 | 1,9 % / 5,6 % | 6,9 % | [ … ] | 10,9 |
| YOLO11n | 0,596 | 1,9 % / 5,6 % | 8,4 % | [ … ] | 11,1 |
| YOLOv8n | 0,584 | 3,7 % / 8,3 % | 8,7 % | [ … ] | 10,9 |
| Cible | ≥ 0,70 | max ≤ 10 % | – | – | ≥ 5 |

L'erreur totale compare le nombre de véhicules. L'erreur détaillée compare classe par classe et sens
par sens : elle révèle les erreurs qui se compensent. Exemple sur route1 : 16 véhicules comptés pour
16 réels, donc 0 % d'erreur totale, mais un camion compté deux fois comme voiture et une moto oubliée,
donc 25 % d'erreur détaillée.

| Vidéo | Contenu | Voiture | Moto | Bus | Camion |
|---|---|---|---|---|---|
| route1 | plein jour, trafic dense | 13 | 1 | 0 | 2 |
| route2 | coucher de soleil, motos | 33 | 2 | 0 | 1 |
| route3 | faible lumière, route mouillée, poids lourds | 23 | 0 | 0 | 3 |
| route4 | deux sens, un bus | 10 | 0 | 1 | 0 |
| route5 | voie de bus, deux sens | 0 | 0 | 4 | 0 |

Les vans et les pick-up sont comptés comme voitures. [ Qui a vérifié le comptage manuel, et quand ? ]

[ Capture d'écran de la comparaison dans MLflow ]

**Modèle retenu : YOLO26n**, parce qu'il a la meilleure mAP et la plus faible erreur détaillée, pour une
vitesse comparable. L'écart avec YOLO11n reste faible sur 93 véhicules. La mAP n'atteint pas la cible de
0,70 à cause de la classe camion (0,37) ; voiture (0,73) et bus (0,84) la dépassent.

## 4. Réglages

| Réglage modifié | Avant | Après | Effet sur l'erreur de comptage |
|---|---|---|---|
| Taille d'image (sur route1) | 640 | 960 | erreur détaillée 25 % → 18,75 %, mais mAP 0,64 → 0,60 et 4,5 images/s : refusé |
| [ … ] | [ … ] | [ … ] | [ … ] |

## 5. Mise en production

Le modèle retenu est exporté en OpenVINO, puis enregistré dans MLflow avec l'alias `production`, que
l'API charge au démarrage. Vitesse avant export : 10,9 images/s ; après : 12,9 images/s.
mAP avant export : 0,644 ; après : 0,638. Les erreurs de comptage sont identiques.

## 6. Limites et suites

- Erreurs observées : [ véhicules cachés, nuit, pluie… avec une image pour chaque cas ].
- Un changement d'identifiant près de la ligne peut faire oublier ou recompter un véhicule.
- Vitesse estimée (BE14) : [ faite / non faite ; écart mesuré avec une vitesse connue ].

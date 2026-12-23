# Démo du Membre 1 (environ 3 minutes)

**À préparer la veille :** vidéo annotée déjà produite, MLflow lancé, chiffres du chapitre sous les yeux.

1. **La vidéo annotée (1 min).** Montrer un véhicule qui franchit la ligne : son identifiant reste le
   même, le compteur augmente d'un seul. Donner le comptage manuel, puis celui du modèle.
2. **MLflow (1 min).** Montrer les trois modèles côte à côte et expliquer le choix en une phrase.
3. **La production (30 s).** Montrer l'alias `production`, puis passer la parole au Membre 2 : son API
   charge ce modèle.
4. **Une erreur réelle (30 s).** Montrer un cas raté et dire pourquoi. Le jury y verra que vous
   connaissez les limites.

## Questions probables

**Comment évitez-vous de compter deux fois le même véhicule ?**
ByteTrack donne un identifiant stable, et chaque identifiant n'est compté qu'une fois. Le risque qui
reste est le changement d'identifiant ; nous le mesurons.

**Pourquoi ne pas avoir entraîné votre modèle ?**
Le sujet demande un YOLO pré-entraîné, et COCO contient déjà les quatre classes. Un entraînement ne se
justifie que si la mAP reste sous la cible.

**Pourquoi deux métriques, mAP et erreur de comptage ?**
La mAP juge chaque image seule. L'erreur de comptage juge le résultat donné à l'utilisateur, suivi compris.

**Pourquoi OpenVINO ?**
Le serveur n'a pas de carte graphique. OpenVINO accélère le calcul sur processeur Intel ; donner votre mesure.

**Pourquoi ByteTrack et pas BoT-SORT ?**
La caméra est fixe : reconnaître l'apparence apporte peu et ralentit.

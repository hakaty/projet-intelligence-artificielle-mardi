# ADR 004 : Choix du modèle et du seuil pour MaintAI

Date : 17/11/2026 · Auteurs : Malak AZALIM

## Contexte

MaintAI doit détecter les pannes d'une machine à partir de relevés de capteurs ; une panne manquée arrête la ligne de production et coûte plus cher qu'une fausse alerte. Plusieurs réglages ont été entraînés et comparés dans MLflow, sur les données synthétiques `data/sensors.csv` suivies par DVC.

## Options étudiées

1. Régression logistique, `C=1.0`, seuil `0.3` (run `5ee28ffe0882454cb2175125cabb795c`) : rappel 0,750, précision 0,622, accuracy 0,904. Bon compromis, mais 25 % des pannes sont encore manquées.
2. Régression logistique, `C=0.01`, seuil `0.3` (run `f29f250e4cbb4235b5adc7a10b074ce1`) : rappel 0,691, précision 0,653, accuracy 0,908. Plus précise, mais manque plus de pannes.
3. Régression logistique, `C=1.0`, seuil `0.2` (run `3a7b2f0ceb1842ba9b97d6d7d6a2a6f8`) : rappel 0,838, précision 0,543, accuracy 0,882. Détecte le plus de pannes, au prix de plus de fausses alertes.
4. Forêt aléatoire, seuil `0.3` (run `d1af46b1b4e349a5a8d28b6bda2e85b6`) : rappel 0,728, précision 0,562, accuracy 0,886. Plus lourde à entraîner et sans gain de rappel.

## Décision

Je retiens l'option 3 : régression logistique `C=1.0` avec un seuil d'alerte de `0,2`, identifiant de run MLflow `3a7b2f0ceb1842ba9b97d6d7d6a2a6f8`, entraînée sur les données `data_md5 = 73e0b7cb3c6f795c70c3ddf970b99c15` (version v1, 5000 relevés). La contrainte métier — éviter une panne manquée — prime sur la précision : cette option a le rappel le plus élevé (0,838).

## Conséquences

La décision facilite la détection précoce des pannes et réduit le risque d'arrêt de production. Elle rend plus fréquentes les fausses alertes (précision 0,543), que les équipes de maintenance devront filtrer. Il faudra surveiller la dérive des données et réentraîner le modèle sur des relevés réels ; le run v2 (`c2194b2404c049e7a12ffeca708db11b`, `data_md5 = 93fdeef2cac1893c4f720c16457eea75`) montre d'ailleurs qu'un changement de données modifie les métriques à réglages égaux (rappel 0,741), sans que cela prouve une amélioration du modèle. Le code reste livré par Git, les données par DVC, et le modèle avec ses versions exactes par MLflow.

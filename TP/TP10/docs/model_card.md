# Fiche du modèle : MaintAI, prédiction de panne

Version : 1.0.0 · Date : 22/12/2026 · Équipe : MaintAI

## Ce que fait le modèle

MaintAI est un modèle de classification binaire basé sur une régression logistique utilisant des variables standardisées.

Il reçoit quatre mesures de capteurs industriels et calcule une probabilité de panne. Une alerte est déclenchée lorsque cette probabilité atteint le seuil choisi. La décision finale d'intervention appartient au technicien.

## Données

Les données utilisées sont synthétiques et représentent des relevés de machines industrielles.

| Variable | Description | Unité |
|---|---|---|
| temperature_c | Température | °C |
| vibration_mm_s | Vibration | mm/s |
| load_pct | Charge de la machine | % |
| runtime_hours | Durée de fonctionnement | heures |

La variable cible `failure` indique la présence (1) ou l'absence (0) d'une panne.

Les données sont séparées en un jeu d'entraînement et un jeu de test indépendant. Le jeu de test contient 1 000 relevés, dont 136 pannes, soit 13,6 %.

## Performances

Les performances mesurées sur le jeu de test au seuil de 0,15 sont les suivantes :

| Métrique | MaintAI | Jamais de panne |
|---|---:|---:|
| Rappel | 87,5 % | 0 % |
| Précision | 50,0 % | 0 % |
| F1 | 0,636 | 0 |
| Exactitude | 86,4 % | 86,4 % |
| Coût total | 348 500 DH | 1 360 000 DH |

### Matrice de confusion

| | Panne prédite | Absence de panne prédite |
|---|---:|---:|
| Panne réelle | 119 | 17 |
| Absence de panne réelle | 119 | 745 |

Malgré une exactitude identique à la méthode « jamais de panne », MaintAI détecte 87,5 % des pannes et réduit considérablement le coût des erreurs.

## Seuil d'alerte

Seuil utilisé : 0,15

Le seuil est choisi selon l'ADR 009, en tenant compte des coûts suivants :

- Panne non détectée : 10 000 DH.
- Fausse alerte : 1 500 DH.
- Seuil théorique : 0,1304.
- Seuil optimal mesuré : 0,15.
- Coût minimal : 348 500 DH.
- Économie par rapport au seuil initial de 0,30 : 84 500 DH, soit 19,5 %.

## Ce qui compte pour le modèle

| Variable | Coefficient | Importance par permutation |
|---|---:|---:|
| vibration_mm_s | 2,164 | 0,519 |
| temperature_c | 1,370 | 0,171 |
| load_pct | 1,248 | 0,162 |
| runtime_hours | 0,718 | 0,055 |

La vibration est la variable la plus importante, suivie de la température, de la charge et des heures de fonctionnement.

L'endpoint `/v1/explain` permet d'obtenir les contributions individuelles des variables pour expliquer une prédiction.

Pour un relevé de 72,5 °C, 6,1 mm/s, 85 % de charge et 15 000 heures, le modèle donne une probabilité de panne de 95,53 %.

Ces contributions expliquent la prédiction du modèle, mais ne prouvent pas les causes physiques de la panne.

## Limites

- Les données sont synthétiques et ne représentent pas toutes les situations industrielles réelles.
- Le modèle utilise seulement quatre variables.
- Les conditions environnementales et l'historique des interventions ne sont pas directement pris en compte.
- Les prédictions peuvent être moins fiables en dehors des plages d'entraînement.
- Le modèle peut produire des fausses alertes et manquer certaines pannes.
- Une validation sur des données industrielles réelles est nécessaire avant une utilisation en production.

## Usage prévu

MaintAI est destiné à l'aide à la décision en maintenance prédictive. Il permet d'identifier les machines présentant un risque de panne et de prioriser les interventions.

Il ne doit pas remplacer l'expertise du technicien, déclencher automatiquement l'arrêt d'une machine critique ou être utilisé comme unique système de sécurité industrielle.
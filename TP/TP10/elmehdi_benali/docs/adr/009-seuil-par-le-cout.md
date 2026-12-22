# ADR 009 — Choisir le seuil par le coût

Auteur : El Mehdi Benali · Groupe : G2 · Date : 22/12/2026 à 17h27

## Contexte
Une panne non détectée coûte 10 000 DH et une fausse alerte 1 500 DH, hypothèses du TP. Il faut comparer les seuils sur les mêmes données de test.

## Options étudiées — résultats mesurés sur le PC

| Seuil | VP | FP | FN | VN | Rappel | Précision | F1 | Coût DH |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0,30 | 102 | 62 | 34 | 802 | 0,750 | 0,622 | 0,680 | 433 000 |
| 0,35 (meilleur F1) | 98 | 53 | 38 | 811 | 0,721 | 0,649 | 0,683 | 459 500 |
| 0,15 (coût minimal) | 119 | 119 | 17 | 745 | 0,875 | 0,500 | 0,636 | 348 500 |

Seuil théorique sous hypothèse de probabilités calibrées : 1 500 / 11 500 ≈ 0,1304.

## Décision
Retenir provisoirement 0,15, qui minimise le coût sur le jeu de test synthétique de référence. Il produit 238 alertes et laisse 17 pannes non détectées sur 1 000 relevés, contre 164 alertes et 34 pannes ratées à 0,30.

## Conséquences
Le rappel augmente au prix de davantage de fausses alertes. Ces résultats ont été reproduits sur le PC avec des données synthétiques. Réviser le seuil selon les données réelles, la calibration et les coûts de l’atelier.

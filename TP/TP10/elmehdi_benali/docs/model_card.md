# Fiche du modèle : MaintAI, prédiction de panne

Version : 1.0.0 · Date : 22/12/2026 à 17h27 · Auteur : El Mehdi Benali · Groupe : G2

## Ce que fait le modèle
Régression logistique standardisée donnant une probabilité de panne et une alerte à partir de quatre relevés. Le technicien prend la décision d’intervention.

## Données
Données synthétiques générées (`maintai.dataset`) : 5 000 relevés, 13,56 % de pannes sur l’échantillon standard ; 80 % entraînement et 20 % test avec stratification. Variables : temperature_c (°C), vibration_mm_s (mm/s), load_pct (%), runtime_hours (heures) ; cible : failure.

## Performances
Sur le PC, après entraînement avec les paramètres par défaut : au seuil 0,15, rappel 0,875, précision 0,500, F1 0,636, exactitude 0,864 ; la baseline « jamais de panne » a une exactitude de 0,864 et un rappel nul. 

## Seuil d'alerte
Seuil utilisé : 0,15

Pour 10 000 DH par panne ratée et 1 500 DH par fausse alerte, le balayage sur le PC retient 0,15 (coût 348 500 DH pour 1 000 relevés). Voir ADR 009.

## Ce qui compte pour le modèle
Dans le modèle entraîné, les coefficients standardisés sont : vibration_mm_s 2,164 ; temperature_c 1,370 ; load_pct 1,248 ; runtime_hours 0,718. `/v1/explain` présente les contributions locales au logit et la probabilité ; elles décrivent le modèle, pas la cause physique.

## Limites
Données synthétiques ; variables de contexte manquantes ; performances non validées sur de vraies machines ; entrées hors distribution et dérive possibles ; coûts et seuil à revoir avec l’atelier ; probabilités non garanties calibrées.

## Usage prévu
Aider à prioriser les inspections avec validation humaine. Ne pas utiliser seul pour arrêter ou redémarrer une machine ou remplacer une procédure de sécurité.

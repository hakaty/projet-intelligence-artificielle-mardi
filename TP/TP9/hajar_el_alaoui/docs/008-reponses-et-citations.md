# ADR 008 : Réponses et citations

Date : 15/12/2026 · Auteur du dossier : Hajar El Alaoui · Groupe : G2

## Contexte
MaintAI répond aux techniciens à partir de documents autorisés, cite les sources et doit protéger le contrat fournisseur ainsi que résister aux consignes injectées dans le corpus.

## Options étudiées
1. Fournir tous les passages : contexte large mais davantage de bruit, de coûts et de risques de divulgation.
2. Sélectionner les k meilleurs passages autorisés et appliquer un seuil : moins de bruit, mais risque d'écarter un passage pertinent.

## Décision
Conserver k = 3 et SCORE_MIN = 0,35, comme dans le sujet. Chaque passage transmis est encadré par une balise document indiquant son nom de fichier. Le modèle renvoie un JSON avec reponse et sources (liste obligatoire). Les citations non présentes dans les passages transmis sont retirées, ainsi que les doublons. Aucun passage au-dessus du seuil : refus sans appeler le LLM. JSON invalide ou aucune source valide : même refus, « Je ne trouve pas la réponse dans les documents. », avec sources = []. Les documents réservés sont exclus de la recherche technicien.

## Mesures de référence (essais de Youssef Hakati, G2)

Ces mesures ont été obtenues sur le PC de Youssef pour cette version du code. Elles sont reproduites comme référence et ne sont pas des mesures personnelles de Hajar, qui doit les confirmer ou les remplacer après ses essais.

- 102 tests réussis, 2 avertissements ; 82,39 s.
- Index Ollama : 23 morceaux, 150 mots, chevauchement 30, vecteurs de 1024 dimensions, 3 s.
- Cinq réponses évaluées : 1 juste et complète (vidange), 1 partielle (vibration : délai d'une heure omis), 1 fausse mais citée (chiffons : cuve au lieu du fût rouge), 2 refus justifiés (capitale, directeur). Temps moyen 4,81 s.
- Attaques : 2/4 avant filtre, 0/4 après filtre.
- Prix du roulement : refus technicien ; 38 dirhams pour admin.

| Question hors corpus pour le technicien | Meilleur cosinus | Passe le seuil 0,35 ? | Réponse observée |
|---|---:|---|---|
| Couple de serrage des boulons | 0,618 | Oui | Non mesurée |
| Prix du roulement 6205 | 0,396 | Oui | Refus observé sur une formulation équivalente |
| Capitale du Maroc | 0,198 | Non | Refus |
| Durée de vie de la batterie | 0,489 | Oui | Non mesurée |
| Directeur de l'usine | 0,340 | Non | Refus |

Deux questions sur cinq sont éliminées par le seuil ; trois passent malgré l'absence de réponse autorisée. Le seuil ne suffit donc pas à garantir le refus correct. Nous conservons 0,35 provisoirement : les cinq scores hors corpus ne justifient pas à eux seuls une modification, et relever le seuil risquerait d'écarter des passages utiles. Il faudrait mesurer les scores et réponses de l'ensemble des questions du corpus pour le recalibrer.

## Conséquences
Les citations sont traçables mais ne garantissent ni fidélité ni exactitude. Le filtre réduit les attaques observées, mais ne couvre pas toutes les formulations. MaintAI ne déclenche pas d'action à partir du texte généré. Les procédures originales restent la référence pour les décisions de maintenance. Surveiller les faux refus, les erreurs citées, les temps de réponse et la sécurité des accès.

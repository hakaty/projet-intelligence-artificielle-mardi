# ADR 007 — Taille des morceaux

**Membre :** Hajar El Alaoui · **Groupe :** G2 · **Date du document :** 07/12/2026 à 17h45

## Contexte

La recherche sémantique de MaintAI doit retrouver les passages utiles parmi les notices et procédures. Le choix de la taille des morceaux influence la qualité de recherche, le nombre de vecteurs et le contexte transmis au LLM en séance 11.

Les mesures ci-dessous proviennent des essais de référence de Youssef Hakati sur cette version du projet ; la validation personnelle de Hajar reste à confirmer.

## Options et mesures

| Taille / chevauchement | Morceaux | Construction | hit@1 | hit@3 |
|---|---:|---:|---:|---:|
| 30 / 10 mots | 118 | 5 s | 0,53 (8/15) | 0,80 (12/15) |
| 60 / 15 mots | 55 | 5 s | 0,60 (9/15) | 0,87 (13/15) |
| 150 / 30 mots | 22 | 3 s | 0,67 (10/15) | 0,87 (13/15) |

Les résultats sont ceux observés sur 15 questions ; ils ne prouvent pas que la même taille sera la meilleure pour tous les corpus.

## Décision

Retenir provisoirement **150 mots avec un chevauchement de 30 mots** : cette configuration obtient le meilleur hit@1 observé (10/15), un hit@3 de 13/15 égal à celui de 60 mots, et produit 22 morceaux dans l’essai réalisé.

## Conséquences et limites

Un morceau plus long offre davantage de contexte au LLM, mais peut aussi contenir des informations inutiles et augmenter la quantité de texte transmise par morceau. Même à 150 mots, la bonne information peut se trouver hors du passage : pour les chiffons, le meilleur morceau du bon manuel commençait après la phrase sur le fût rouge. Il faut examiner les erreurs, réévaluer sur d’autres questions et ne pas confondre une source retrouvée avec une réponse fidèle.

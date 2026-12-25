# Assistant réglementaire (RAG), caméras 511NY et voix

*Chapitre du Membre 4. Les [ … ] restent à remplir avant la remise à Membre 3.*

## 1. Objectif

L'assistant répond en français aux questions sur le Code de la route marocain et cite l'article qui prouve
chaque réponse. S'il ne trouve pas d'article pertinent, il le dit au lieu d'inventer. Ce comportement
compte autant que la qualité des réponses : une amende ou une vitesse fausse serait pire qu'une absence de réponse.

## 2. Corpus

| Document | Articles indexés | Passages |
|---|---|---|
| Loi 52-05 portant Code de la route | 312 sur 318 | 392 |
| Décret 2-10-420, règles de la circulation | 161 | 178 |

Les textes ont été téléchargés le 24/12/2026 depuis maloi.ma et maroctl.com. Ce ne sont pas les PDF officiels :
ils contiennent des fautes de numérisation, et six articles de la loi (59, 174, 280, 288, 306, 311) n'y existent
qu'en arabe. Le remplacement par les PDF officiels, suivis avec DVC, n'a pas été fait.

## 3. Méthode

### 3.1 Approche A, la référence

Le texte est coupé en morceaux de 2 000 caractères, sans tenir compte des articles. La question et les morceaux
sont transformés en vecteurs, et les 5 morceaux les plus proches sont gardés.

### 3.2 Approche B, retenue

1. **Découpage par article** : un passage correspond à un article, précédé de son titre et de son chapitre.
   Un article long est coupé entre deux alinéas, à 1 200 caractères au plus.
2. **Recherche hybride** dans Qdrant : BGE-M3 cherche par le sens, BM25 par les mots exacts. Les deux listes
   sont fusionnées avec RRF, qui combine les rangs.
3. **Reranker** bge-reranker-v2-m3 : il relit les 10 meilleurs passages avec la question et garde les 5 premiers.
4. **Abstention** : si la meilleure note du reranker est sous 0,10, l'assistant s'arrête sans appeler le LLM.
5. **Rédaction** : le LLM reçoit les 5 passages numérotés et doit citer un numéro après chaque phrase.
6. **Contrôle des citations** : le programme retire les numéros qui n'existent pas. Une réponse sans aucune
   source valable est redemandée une fois, puis remplacée par une abstention.

Le contrôle vérifie que la source citée existe, pas que la phrase la résume fidèlement : c'est ce que mesure
la fidélité (section 5).

### 3.3 Fonctionnement sans carte graphique

BGE-M3 et le reranker sont utilisés en version ONNX int8 : environ 570 Mo chacun au lieu de 2,3 Go. Sur un
processeur Intel Core i5-1145G7, une réponse complète prend 4,0 s en moyenne avec un LLM par API. Pour tenir ce temps, le reranker
relit 10 passages au lieu des 20 prévus au départ.

## 4. Évaluation de la recherche

Le jeu de test contient 50 questions : 30 sur un article, 10 sur deux articles, 10 hors du corpus. Elles ont été
rédigées à partir du texte des articles, avec l'aide d'un assistant IA. Le 25/12/2026, les articles
attendus des 40 questions du corpus ont été comparés au texte indexé, aussi avec cet assistant : tous répondent bien
à la question. [ Relu par El Mehdi Benali le : date ]

Résultats sur les 40 questions dont la réponse est dans le corpus :

| Variante | MRR | Recall@5 |
|---|---|---|
| A : taille fixe, vecteurs seuls | 0,75 | 0,88 |
| B1 : un passage par article | 0,87 | 0,93 |
| B2 : + BM25 | 0,83 | 0,90 |
| **B3 : + reranker (retenue)** | **0,93** | **0,95** |
| Cible | ≥ 0,70 | ≥ 0,85 |

- Le **MRR** indique si le bon article est bien classé (1 = toujours premier). Le **Recall@5** donne la part des
  articles attendus présents dans les 5 premiers.
- Le découpage par article apporte le plus gros gain.
- BM25 seul fait légèrement baisser les scores sur ces questions. L'effet du reranker sans BM25 n'a pas été mesuré.
- Avec 40 questions, un écart de 0,02 ou 0,03 correspond à une seule question : il ne prouve rien.

Trois questions n'ont pas tous leurs articles dans les 5 premiers. Deux portent sur une règle et sa sanction, qui
sont dans deux textes différents : l'assistant trouve la règle dans le décret, mais pas l'amende dans la loi.

## 5. Évaluation des réponses

Mesure du 25/12/2026 sur les 50 questions, avec l'API Groq, suivie dans MLflow (expérience `assistant-rag`).
Le modèle `qwen/qwen3.8-27b` rédige, `openai/gpt-oss-120b` note la fidélité et `openai/gpt-oss-20b` la pertinence.
Mistral était prévu, mais son API demandait un abonnement.

| Mesure | Résultat | Cible |
|---|---|---|
| Fidélité (RAGAS) | **0,96** | ≥ 0,85 |
| Pertinence (RAGAS) | 0,799 | ≥ 0,80 |
| Citations exactes | 37 sur 38 (97 %) | ≥ 90 % |
| Abstentions correctes | 10 sur 10 | ≥ 90 % |
| Temps moyen de réponse | 4,0 s (maximum 8 s) | ≤ 5 s |

- La **fidélité** vérifie que la réponse s'appuie sur les articles, la **pertinence** qu'elle répond à la question.
  Elles portent sur les 38 réponses données : l'assistant s'est abstenu sur 2 des 40 questions du corpus.
- La pertinence est **juste sous la cible**. Elle est calculée avec 2 questions générées par réponse, au lieu des 3
  par défaut, pour respecter la limite gratuite de 100 requêtes par jour et par modèle.
- Les notes viennent de modèles différents de celui qui rédige, mais restent celles d'un LLM. Les citations exactes et
  les abstentions sont comptées sans LLM.

Les réponses les moins bonnes montrent trois défauts :

| Question | Problème |
|---|---|
| Vitesse en ville et sanction d'un dépassement de 60 km/h (fidélité 0,33) | L'article de la sanction n'est pas trouvé, donc l'amende n'est pas donnée. |
| Marche arrière sur une autoroute (fidélité 0,50) | L'amende citée vise le fait de traverser la bande centrale ; la réponse oublie cette condition. |
| De quel côté dépasser un véhicule | L'article attendu n'est pas trouvé : la réponse s'appuie sur deux articles voisins. |

![Comparaison des quatre variantes dans MLflow](images/mlflow-assistant-rag.png)

## 6. Réglage de l'abstention

| Seuil | Bonnes questions refusées | Questions hors corpus arrêtées |
|---|---|---|
| 0,35 (valeur de départ) | 6 sur 40 | 10 sur 10 |
| **0,10 (retenu)** | 2 sur 40 | 9 sur 10 |

La question hors corpus qui passe le seuil a ensuite été refusée par le LLM, d'où les 10 abstentions sur 10.
Le seuil a été choisi sur les questions qui servent aussi à le mesurer : il faudrait le confirmer sur d'autres.

## 7. Caméras 511NY et voix

- **Caméras** : la liste est gardée une heure et les appels sont limités à 10 par minute. L'application lit 10 à
  60 s du flux, analyse 5 images avec le modèle de Membre 1 et renvoie la plus chargée. C'est une détection sur
  image, pas un comptage par ligne. La clé n'est lue que dans la variable `NY511_API_KEY`.
  Le code n'a été testé qu'avec une API simulée. Lors de l'essai du 25/12/2026, l'ancienne adresse de l'API ne donnait
  plus la liste des caméras : 511NY a changé de plateforme. L'accès se demande maintenant par formulaire, et la liste
  est fournie en XML. En attendant cet accès, l'API renvoie une erreur 503 et le reste de l'application n'en dépend pas.
- **Voix** : faster-whisper « small » transcrit la question sur le serveur, et le fichier audio est supprimé
  aussitôt. Sur 30 questions lues par une voix de synthèse, le taux d'erreur de mots est de **3,5 %** (11 mots sur 313,
  cible : moins de 15 %), et 22 questions sont transcrites sans faute. La transcription prend environ 3 s par question.
  Ce test est plus facile que la réalité : il n'y a ni bruit, ni accent, ni vrai micro.

## 8. Tests

39 tests automatiques vérifient le découpage, le format des réponses, les citations, l'abstention, les pannes
(503), les caméras avec une API simulée, le corpus et la voix. Aucun n'utilise de vraie clé.

## 9. Limites et suites

- **Modèle local peu fiable** : sans API, l'assistant utilise `qwen2.5:3b` avec Ollama. Pour un camion de 25 tonnes
  hors agglomération, il a répondu 90 km/h au lieu de 70, tout en citant le bon article. Il met aussi 30 à 50 s à
  répondre. Il ne sert donc que de secours.
- **LLM par API** : l'offre gratuite de Groq s'arrête à 100 requêtes par jour et par modèle, ce qui suffit pour une
  démonstration mais pas pour un vrai service.
- **Règle et sanction séparées** : chercher la règle, puis relancer une recherche pour l'amende, améliorerait les
  questions sur deux articles.
- **Caméras** : adapter le code au nouveau flux de 511NY quand l'accès sera accordé.
- **Voix** : refaire la mesure avec de vraies personnes.
- **Corpus** : les textes officiels, l'arabe et les guides de la NARSA restent à ajouter.
- L'assistant informe, il ne remplace pas le texte publié au Bulletin officiel.

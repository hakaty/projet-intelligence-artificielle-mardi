# Compte rendu — TP8 : LLM et recherche par le sens

**Groupe :** G2 · **Membre :** Hajar El Alaoui · **Date du document :** 07/12/2026 à 17h45

**Provenance des mesures :** résultats de référence réalisés sur la version du projet utilisée par Youssef Hakati. Les essais personnels de Hajar restent à confirmer.

## 1. Mise en place

- Python 3.11.9 sous Windows ; environnement virtuel `.venv`.
- Ollama : `qwen2.5:1.5b` et `qwen3-embedding:0.6b` présents dans `ollama list`.
- Dernière ligne de pytest avant correction : non relevée. Ne pas confondre avec le résultat après correction.
- Après correction : **73 passed, 4 warnings in 32.01s**. Tests des deux sprints : 23 passed in 0.81s.

## 2. Sprint 1 — Extraction d’un incident

### Prédiction

Prédictions personnelles avant les essais : non communiquées ; à compléter uniquement si elles ont été réellement notées avant les mesures.

### Implémentation

```python
class Incident(BaseModel):
    """Le formulaire que le LLM doit remplir."""

    machine: str
    symptome: Literal["surchauffe", "vibration", "bruit", "fuite", "arret", "autre"]
    urgence: int = Field(ge=1, le=3)
    temperature_c: float | None = Field(default=None, ge=-20, le=150)

def extraire_incident(message: str, llm: LLM) -> Incident:
    """Demande au LLM de remplir le formulaire ; vérifie ; renvoie l'erreur une fois ; abandonne."""
    consigne = (
        "Extrais l'incident de ce message de technicien. Réponds uniquement en JSON "
        f"avec les champs machine, symptome, urgence (1 à 3), temperature_c.\n\n{message}"
    )
    # TODO sprint 1 : au plus deux essais.
    #   1. envoyer la consigne au LLM : brut = llm(consigne)
    #   2. lire ET vérifier la réponse : Incident.model_validate_json(brut) ; si elle passe, la rendre
    #   3. si Pydantic lève ValidationError : ajouter l'erreur à la consigne, et recommencer une fois
    #   après deux échecs : raise ValueError("Le LLM n'a pas produit de JSON valide")
    for _ in range(2):
        brut = llm(consigne)
        try:
            return Incident.model_validate_json(brut)
        except ValidationError as err:
            consigne += f"\n\nRéponse invalide : {err.errors()[0]['msg']}. Renvoie uniquement le JSON."
    raise ValueError("Le LLM n'a pas produit de JSON valide")
```

### Résultats réels avec schéma JSON

| Message | Machine | Symptôme | Urgence | Température |
|---|---|---|---:|---:|
| Presse 3 chauffe et vibre | la presse 3 | vibration | 3 | 85 °C |
| Compresseur C2, bruit métallique | Compresseur C2 | bruit | 1 | absente |
| Fuite d’huile sous le tour T1 | T1 | fuite | 2 | absente |
| Convoyeur 4 arrêté | Convoyeur 4 | arret | 3 | absente |
| Pompe P7 un peu chaude | Pompe P7 | autre | 2 | 62 °C |

Cinq incidents valides ont été obtenus avec le schéma imposé. La fonction peut effectuer jusqu’à deux tentatives ; le nombre de premiers essais valides n’a pas été mesuré. Sur la pompe P7, la catégorie « autre » et l’urgence 2 méritent une vérification humaine ; cet exemple ne suffit pas à prouver une erreur de diagnostic.

Deux temps mesurés par `Measure-Command` : presse 3 **4,60 s** ; pompe P7 **3,38 s**. Durées des trois autres messages : non mesurées.

### Comparaison sans schéma

Sur les cinq messages, **0/5 premières réponses brutes valides** avec Pydantic. Ollama a ajouté des balises Markdown et parfois des noms de champs anglais (`symptom`, `urgency`). Le protocole sans schéma valide la première sortie brute ; avec schéma, la fonction peut réessayer : la comparaison ne démontre pas le nombre de premières réponses valides avec schéma.

### Incident valide mais faux

Aucun exemple clairement faux confirmé dans les résultats fournis. À rechercher et documenter si le sujet l’exige : message original, JSON obtenu, référence et raison précise de l’erreur. Une validation Pydantic contrôle le format et les bornes, pas la vérité.

## 3. Sprint 2 — Recherche par le sens

Prédiction avant comparaison des tailles : non communiquée ; à compléter seulement si notée avant les essais.

```python
def decouper(texte: str, taille: int = 60, chevauchement: int = 15) -> list[str]:
    """Des morceaux de `taille` mots ; deux morceaux voisins partagent `chevauchement` mots."""
    if not 0 <= chevauchement < taille:
        raise ValueError("Il faut 0 <= chevauchement < taille")
    # TODO sprint 2 : couper texte.split() en morceaux de `taille` mots, qui avancent de
    #   (taille - chevauchement) mots ; aucun mot ne doit être perdu ; un texte court donne un seul morceau
    mots = texte.split()
    pas = taille - chevauchement
    return [" ".join(mots[i:i + taille]) for i in range(0, max(len(mots) - chevauchement, 1), pas)]

def chercher(question: str, index: Index, embed: Embedder, k: int = 3) -> list[dict]:
    """Les k morceaux les plus proches de la question, du plus proche au moins proche."""
    # TODO sprint 2 :
    #   1. le vecteur de la question, ramené à la longueur 1 (embed, puis normaliser)
    #   2. un cosinus par morceau, en une seule opération (index.vecteurs @ ...)
    #   3. les indices des k plus grands scores, du plus grand au plus petit (np.argsort)
    #   4. pour chacun : la source et le texte du morceau, et son score arrondi à 3 chiffres
    q = normaliser(embed([question]))[0]
    scores = index.vecteurs @ q
    meilleurs = np.argsort(scores)[::-1][:k]
    return [{**index.morceaux[i], "score": round(float(scores[i]), 3)} for i in meilleurs]
```

| Taille | Chevauchement | Nombre de morceaux | Durée index | hit@1 | hit@3 |
|---:|---:|---:|---:|---:|---:|
| 30 mots | 10 | 118 | 5 s | 0,53 (8/15) | 0,80 (12/15) |
| 60 mots | 15 | 55 | 5 s | 0,60 (9/15) | 0,87 (13/15) |
| 150 mots | 30 | 22 | 3 s | 0,67 (10/15) | 0,87 (13/15) |

Les mesures portent sur 15 questions et une exécution observée par configuration. À 60 mots, les trois meilleurs résultats de la question sur la vibration provenaient de `procedure_vibration.md`, scores 0,670, 0,637 et 0,577 ; le premier morceau ne satisfaisait pas le critère de réponse attendu.

### Exemple de question ratée

Pour « Où faut-il jeter les chiffons pleins d’huile ? », le premier résultat de l’index 150 mots provenait de `manuel_atelier.md`, mais le morceau complet commençait après la phrase contenant la réponse. Il mentionnait la cuve pour les huiles usagées, et non le fût rouge destiné aux chiffons souillés. Le bon document peut donc être trouvé sans le bon passage. Les scores relevés lors d’un affichage ultérieur différaient ; le contenu du passage permet néanmoins de constater l’absence de la réponse attendue.

## 4. Décision — ADR 007

Voir [007-taille-des-morceaux.md](007-taille-des-morceaux.md). La configuration de 150 mots, chevauchement 30, est retenue provisoirement car elle obtient le meilleur hit@1 observé et un hit@3 égal à celui de 60 mots. Un contexte plus long peut inclure des détails hors sujet.

## 5. Questions de compréhension

1. **Pourquoi passer le LLM en paramètre ?** Pour remplacer Ollama par un faux modèle lors des tests, notamment en CI, sans dépendance au serveur ni téléchargement de modèle.
2. **Le test avec un faux LLM prouve-t-il que le vrai modèle corrige ses erreurs ?** Non. Il vérifie la logique de nouvelle tentative ; le comportement du vrai modèle doit être mesuré séparément.
3. **Pourquoi utiliser le même embedding pour les documents et les questions ?** Pour que les vecteurs soient dans un espace comparable et que le cosinus ait un sens.
4. **Un score de 0,40 est-il forcément bon ?** Non. Cela dépend du modèle, de la question et des autres passages ; il faut examiner les résultats et évaluer sur plusieurs exemples.

## 6. Ticket de sortie

1. Un incident accepté par Pydantic n’est pas forcément juste : les champs et contraintes sont valides, mais le contenu peut être erroné.
2. Le LLM est un paramètre pour pouvoir le remplacer par un modèle simulé lors des tests.
3. Le même modèle d’embedding assure la comparabilité entre vecteurs des questions et des documents.
4. Point à approfondir : les passages pertinents coupés par le découpage et l’évaluation de la justesse des incidents.

## 7. Rendu Git

Branche prévue : `tp8-hajar`. Commit, lien de pull request et statut CI : à renseigner après publication. Le tag collectif `tp8` existe déjà et ne s’actualise pas automatiquement. Ne pas inclure `.env`, `.venv`, les modèles, les données CSV ni l’index généré.

# Travailler à quatre sur le projet

## La règle d'or

**Personne ne pousse directement sur `main`.** Chacun travaille sur sa branche, puis ouvre une
pull request (PR) que le responsable du dossier ou un autre membre relit avant de fusionner.

## Une seule fois, au début

```bash
git clone https://github.com/hakaty/projet-intelligence-artificielle-mardi.git
cd projet-intelligence-artificielle-mardi
git config user.name  "Prénom Nom"
git config user.email "email-du-compte-github"
```

## À chaque nouvelle tâche

```bash
git switch main
git pull                                   # récupérer le travail des autres
git switch -c m1/comptage-ligne            # m1 = ton numéro de membre, puis la tâche
# ... coder dans TON dossier (projet-comptage-yolo/ml, projet-comptage-yolo/backend, projet-comptage-yolo/frontend ou projet-comptage-yolo/rag) ...
git add projet-comptage-yolo/ml
git commit -m "M1 : comptage par franchissement de ligne"
git push -u origin m1/comptage-ligne
```

Puis sur GitHub : **Compare & pull request** → base `main` → décrire ce qui change → **Create pull request**.
La CI (onglet *Checks*) doit être verte ; un autre membre relit et clique **Merge**.

## Noms de branches et de commits

| Membre | Branche | Commit |
|---|---|---|
| Membre 1 · Hajar | `m1/...` | `M1 : ...` |
| Membre 2 · Malak | `m2/...` | `M2 : ...` |
| Membre 3 · Youssef | `m3/...` | `M3 : ...` |
| Membre 4 · El Mehdi | `m4/...` | `M4 : ...` |

## Si `main` a avancé pendant que tu travaillais

```bash
git switch main && git pull
git switch m1/comptage-ligne
git merge main          # résoudre les conflits s'il y en a, puis git add + git commit
git push
```

## Interdit dans Git

- les fichiers `.env`, les clés (`NY511_API_KEY`, `LLM_API_KEY`, `JWT_SECRET`), les mots de passe ;
- les vidéos, les poids du modèle (`*.pt`), les PDF du corpus : ils passent par **DVC** ;
- le dossier `node_modules/`.

## Toucher au dossier d'un autre

Possible, mais seulement par PR, et le responsable du dossier doit l'approuver (fichier
`.github/CODEOWNERS`). Changer un format de `backend/app/api/schemas.py` = prévenir tout le monde.

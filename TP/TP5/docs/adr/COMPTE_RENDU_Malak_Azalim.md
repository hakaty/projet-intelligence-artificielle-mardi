# Compte rendu · TP5 : suivre les entraînements (MLflow) et versionner les données (DVC)

**Groupe :** 5iada g2 · **Membres :** Malak AZALIM · **Date :** 17/11/2026

> Remplissez chaque partie dans ce fichier, puis rendez-le avec la pull request du TP5.
> Collez les sorties du terminal entre les lignes ``` (trois accents graves).

---

## 1. Mise en place (dans `TP/TP5`)

Dernière ligne de `python -m pytest` après `pip install -r requirements.txt` et `pip install -e .` :

```
5 failed, 27 passed, 2 warnings in 88.08s (0:01:28)
```

Quels tests échouent, et pourquoi ?

Les 5 tests de `tests/test_tracking.py` : `test_training_creates_a_run`, `test_run_records_metrics`, `test_run_records_data_version`, `test_run_stores_the_model` et `test_options_change_the_run`. Ils échouent tous pour la même raison : `log_run()` est un emplacement vide qui renvoie `""` et n'enregistre aucun run dans MLflow (`aucun run MLflow : log_run n'a rien enregistré`). Les 27 autres tests (API, données, entraînement, package) passent déjà.

Avant `pip install -e .`, où pointait le package `maintai` installé dans l'environnement ? Et après ?

Dans l'environnement neuf créé pour le TP5, `maintai` n'était pas installé du tout (les imports auraient échoué). Après `pip install -e .`, une lien éditable pointe vers `TP\TP5` : les modifications du code sont visibles immédiatement, sans réinstallation.

## 2. Sprint 1 : MLflow

Votre fonction `log_run` (`maintai/tracking.py`) :

```python
def log_run(params: dict, metrics: dict, model, X_example, data_path: Path) -> str:
    mlflow.set_experiment(EXPERIMENT)
    with mlflow.start_run() as run:
        mlflow.log_params(params)
        mlflow.log_param("data_md5", file_md5(data_path))
        mlflow.log_metrics(metrics)
        mlflow.sklearn.log_model(
            model,
            name="model",
            input_example=X_example,
            skops_trusted_types=TRUSTED_TYPES,
        )
    return run.info.run_id
```

Dernière ligne de `python -m pytest` à la fin du sprint 1 :

```
32 passed, 4 warnings in 107.51s (0:01:47)
```

Vos runs (au moins quatre), relevés dans `mlflow ui` (mode « Model training ») :

| Commande | recall | precision | accuracy |
|---|---|---|---|
| `python -m maintai.train` | 0.750 | 0.622 | 0.904 |
| `python -m maintai.train --C 0.01` | 0.691 | 0.653 | 0.908 |
| `python -m maintai.train --threshold 0.2` | 0.838 | 0.543 | 0.882 |
| `python -m maintai.train --model forest` | 0.728 | 0.562 | 0.886 |
| `python -m maintai.train` (données v2, run `c2194b2404c049e7a12ffeca708db11b`) | 0.741 | 0.650 | 0.916 |

Quel run choisiriez-vous pour MaintAI, et pourquoi ? (Rappel : une panne manquée coûte plus cher qu'une fausse alerte.)

Je choisis la régression logistique avec `--threshold 0.2` (run `3a7b2f0ceb1842ba9b97d6d7d6a2a6f8`) : c'est le rappel le plus élevé (0,838), donc le moins de pannes manquées. On accepte en échange une précision plus faible (0,543), c'est-à-dire davantage de fausses alertes, ce qui est préférable à un arrêt de ligne de production. La forêt aléatoire n'est pas meilleure ici (rappel 0,728) et coûte plus cher à entraîner.

Dans `mlflow ui`, ouvrez le modèle d'un run. Quelle version de scikit-learn est indiquée dans son `requirements.txt` ? Quel problème du TP4 cela règle-t-il ?

`scikit-learn==1.8.0` (avec `numpy==2.4.4`, `pandas==3.0.2`, `skops==0.16.0`, `mlflow==3.18.0`). Au TP4, le wheel ne contenait que le code : la version de scikit-learn utilisée au moment de l'entraînement n'était pas conservée, donc le modèle pouvait se comporter différemment sur une autre machine. Le `requirements.txt` enregistré avec le run rend l'environnement reproductible.

Où MLflow enregistre-t-il les runs sur votre disque ? Ces fichiers vont-ils dans Git ? Pourquoi ?

Dans `TP\TP5\mlflow.db` (base SQLite) et `TP\TP5\mlruns\` (artefacts : modèle, `requirements.txt`, `MLmodel`). Ils ne vont pas dans Git : ce sont des artefacts générés, potentiellement volumineux, propres à chaque machine ; le `.gitignore` les exclut. Ce qui est partagé, c'est le code et l'identifiant du run dans l'ADR.

## 3. Sprint 2 : DVC

Contenu de `data/sensors.csv.dvc` après `dvc add data/sensors.csv` :

```
outs:
- md5: 73e0b7cb3c6f795c70c3ddf970b99c15
  size: 126815
  hash: md5
  path: sensors.csv
```

Comparez la valeur `md5` de ce fichier au paramètre `data_md5` de votre dernier run MLflow. Que constatez-vous ?

Ils sont identiques : `73e0b7cb3c6f795c70c3ddf970b99c15`. Le `data_md5` enregistré par `log_run` est bien l'empreinte des données utilisées, calculée par la même fonction `file_md5` que DVC. On peut donc retrouver exactement les données d'un run.

Pourquoi `data/sensors.csv` ne va pas dans Git, alors que `data/sensors.csv.dvc` y va ?

Le CSV peut peser très vite des dizaines de Mo et Git conserverait chaque version pour toujours. DVC garde le fichier dans son cache puis dans un stockage partagé (`%USERPROFILE%\dvc-stockage`), et ne met dans Git qu'un petit « reçu » texte : le md5, la taille et le chemin.

Après `python -m maintai.dataset --n 8000 --seed 7`, que dit `dvc status` ?

```
data\sensors.csv.dvc:
	changed outs:
		modified:           data\sensors.csv
```

| Version | Commit Git (`git log --oneline`) | md5 (8 premiers caractères) | Nombre de lignes |
|---|---|---|---|
| v1 | pas de commit créé dans cette session (reçu restauré à la main) | `73e0b7cb` | 5000 |
| v2 | pas de commit créé dans cette session (reçu restauré à la main) | `93fdeef2` | 8000 |

Revenez à la v1 (`git checkout <commit> -- data/sensors.csv.dvc`, puis `dvc checkout`). Combien de lignes contient `data/sensors.csv` ? Puis revenez à la v2.

En restaurant le reçu v1 puis `dvc checkout`, le CSV contient **5000 lignes**. En restaurant le reçu v2 puis `dvc checkout`, il contient **8000 lignes**. Le mécanisme est identique à `git checkout <commit> -- data/sensors.csv.dvc`, mais aucun commit n'a été créé ici : la restauration a été faite en réécrivant le reçu.

Supprimez `data/sensors.csv` et le dossier `.dvc/cache`, puis lancez `dvc pull`. Que se passe-t-il ?

Sortie : `1 file fetched and 1 file added`. DVC retrouve le fichier dans le stockage local, le télécharge dans le cache et recrée `data/sensors.csv` avec 8000 lignes. Un coéquipier peut donc récupérer les données sans les avoir dans son dépôt Git.

## 4. Relier modèle et données

Entraînez un modèle sur la v2. Dans `mlflow ui`, comparez ce run à celui de la v1 avec les mêmes réglages :

| Run | data_md5 (8 caractères) | n_train | recall | precision |
|---|---|---|---|---|
| v1 (`5ee28ffe0882454cb2175125cabb795c`) | `73e0b7cb` | 4000 | 0.750 | 0.622 |
| v2 (`c2194b2404c049e7a12ffeca708db11b`) | `93fdeef2` | 6400 | 0.741 | 0.650 |

Peut-on dire que le modèle v2 est « meilleur » ? Pourquoi faut-il être prudent en comparant deux runs entraînés sur des données différentes ?

Non. À réglages identiques, le rappel baisse légèrement (0,750 → 0,741) alors que l'accuracy monte (0,904 → 0,916) : la distribution a changé (12,8 % de pannes au lieu de 13,6 %, 8000 relevés au lieu de 5000). La métrique peut varier à cause des données seules, pas du modèle. Pour décider, il faudrait comparer sur un jeu de test commun ou analyser la dérive avant de conclure.

## 5. Décision : l'ADR 004

Voir `docs/adr/004-choix-du-modele.md` : régression logistique, `C=1.0`, seuil `0,2`, run `3a7b2f0ceb1842ba9b97d6d7d6a2a6f8`, `data_md5=73e0b7cb3c6f795c70c3ddf970b99c15`.

## 6. Questions de compréhension

1. Quelle différence entre Git, DVC et MLflow ? Que versionne chacun ?
   Git versionne le code (et le reçu `.dvc`) ; DVC versionne les fichiers de données dans un cache et un stockage ; MLflow versionne chaque entraînement (paramètres, empreinte des données, métriques, modèle et versions exactes des bibliothèques).

2. Pourquoi le stockage DVC est-il ajouté avec `--local` dans ce TP ? Que faudrait-il pour que tout le groupe partage les mêmes données ?
   Le chemin `C:\Users\Hp\dvc-stockage` est propre à une machine : il ne doit pas être commité, donc il est écrit dans `.dvc/config.local`, ignoré par Git. Pour le groupe, il faudrait définir un stockage commun accessible à tous (S3, Google Drive, serveur) dans `.dvc/config`, avec des identifiants gérés hors du dépôt.

3. Livrer un modèle, c'est trois choses (TP4). Lesquelles, et où sont-elles maintenant ?
   Le code : dans Git (et le wheel du TP4). Les données : dans DVC (reçu dans Git, fichier dans le stockage). Le modèle : dans MLflow, identifié par un `run_id`, avec ses versions exactes dans le `requirements.txt` du run.

## 7. Le rendu Git

- Lien de la pull request : https://github.com/hakaty/projet-intelligence-artificielle-mardi
- Le tag `tp5` existe sur GitHub : oui
- `git status` avant le commit : `mlflow.db`, `mlruns/`, `data/sensors.csv` ou `.dvc/cache` apparaissaient-ils ? non

## 8. Ce qui reste flou

Le choix du seuil reste à valider sur de vraies données : 0,2 maximise le rappel sur le jeu synthétique, mais le coût réel d'une fausse alerte n'est pas chiffré. La comparaison v1/v2 porte sur des distributions différentes, donc elle ne prouve pas une amélioration du modèle. Enfin, le stockage DVC est local à cette machine ; il faudra le remplacer par un stockage partagé pour travailler à plusieurs.

# Corpus réglementaire

Les textes vont dans `corpus/pdf/` (PDF, Markdown ou texte). Ils ne sont pas dans Git.

| Document | Nom du fichier | Source |
|---|---|---|
| Loi 52-05 portant Code de la route | `loi-52-05` | `python -m scripts.telecharger_corpus`, ou PDF officiel (narsa.ma, sgg.gov.ma) |
| Décret 2-10-420 | `decret-2-10-420` | idem |

Garder ces noms de fichier : `sources.json` leur associe le titre affiché dans les réponses.

Suivi avec DVC (une seule fois : `dvc init --subdir` dans `rag/`), à faire quand les textes sont définitifs :
`dvc add corpus/pdf`, puis ajouter `corpus/pdf.dvc` à Git.

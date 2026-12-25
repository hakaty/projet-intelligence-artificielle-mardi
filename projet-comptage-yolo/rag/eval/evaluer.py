"""Mesure l'assistant sur les 50 questions et enregistre les résultats dans MLflow.

  python -m eval.evaluer                  recherche : approche A, puis chaque amélioration de B (sans LLM)
  python -m eval.evaluer --reponses       + réponses du LLM : citations, abstention, temps
  python -m eval.evaluer --reponses --ragas    + fidélité et pertinence (RAGAS, LLM utilisé comme juge)
  --limite 10                             seulement 10 questions, pour un essai rapide

Le corpus doit déjà être indexé (python -m scripts.indexer). Résultats de l'écran Corpus : data/qualite.json.
"""
import argparse
import asyncio
import json
import os
import statistics
import time
from pathlib import Path

from assistant import config, corpus_admin, index, llm, service
from assistant.decoupage import lire_fichier, taille_fixe

QUESTIONS = Path(__file__).with_name("questions.jsonl")
COLLECTION_A = "eval_approche_a"
VARIANTES = ("A_taille_fixe", "B1_par_article", "B2_hybride", "B3_hybride_reranker")


def cle(document: str, article: str) -> str:
    """« Loi 52-05 · Code de la route », « Art. 9 » -> « Loi 52-05, Art. 9 », comme dans questions.jsonl."""
    return f"{document.split(' · ')[0]}, {article}"


def indexer_approche_a() -> None:
    if index.client().collection_exists(COLLECTION_A):
        return
    passages, infos = [], []
    for d in corpus_admin._registre()["documents"].values():
        if d["status"] == "indexed":
            for p, articles in taille_fixe(d["document"], lire_fichier(config.CORPUS / d["file"])):
                passages.append(p)
                infos.append({"articles": [cle(p.document, a) for a in articles]})
    print(f"Indexation de l'approche A ({len(passages)} morceaux)...")
    index.creer_collection(COLLECTION_A, passages, infos)


def chercher(question: str) -> dict[str, list[dict]]:
    """Les passages trouvés par chaque variante."""
    hybride = index.rechercher(question)
    return {
        "A_taille_fixe": index.rechercher(question, 5, hybride=False, collection=COLLECTION_A),
        "B1_par_article": index.rechercher(question, 5, hybride=False),
        "B2_hybride": hybride[:5],
        "B3_hybride_reranker": index.reclasser(question, hybride)[:5],
    }


def rang_et_rappel(passages: list[dict], attendus: list[str]) -> tuple[float, float]:
    """(1 / rang du premier bon passage, part des articles attendus présents)."""
    trouves = [p.get("articles") or [cle(p["document"], p["article"])] for p in passages]
    rang = next((i for i, t in enumerate(trouves, 1) if set(t) & set(attendus)), None)
    return (1 / rang if rang else 0.0), len(set(attendus) & {a for t in trouves for a in t}) / len(attendus)


def evaluer_recherche(questions: list[dict]) -> dict[str, dict[str, float]]:
    brut = {v: {"mrr": [], "recall_at_5": []} for v in VARIANTES}
    notes = {True: [], False: []}  # meilleure note du reranker, selon que le corpus a la réponse ou non
    for i, q in enumerate(questions, 1):
        print(f"\rRecherche {i}/{len(questions)}", end="", flush=True)
        resultats = chercher(q["question"])
        notes[bool(q["articles"])].append(resultats["B3_hybride_reranker"][0]["score"])
        if q["articles"]:
            for v, passages in resultats.items():
                mrr, rappel = rang_et_rappel(passages, q["articles"])
                brut[v]["mrr"].append(mrr)
                brut[v]["recall_at_5"].append(rappel)
                if v == VARIANTES[-1] and rappel < 1:
                    print(f"\n  manqué : {q['question']} attendu {q['articles']}, "
                          f"trouvé {[cle(p['document'], p['article']) for p in passages]}")
    print()
    mesures = {v: {k: statistics.mean(x) for k, x in m.items() if x} for v, m in brut.items()}
    seuil = config.SEUIL_ABSTENTION
    if notes[False]:
        mesures[VARIANTES[-1]]["seuil_refuse_hors_corpus"] = statistics.mean(n < seuil for n in notes[False])
    if notes[True]:
        mesures[VARIANTES[-1]]["seuil_accepte_corpus"] = statistics.mean(n >= seuil for n in notes[True])
    print("Notes du reranker, questions du corpus (croissant) :", [round(n, 2) for n in sorted(notes[True])])
    print("Notes du reranker, hors corpus (croissant)        :", [round(n, 2) for n in sorted(notes[False])])
    return mesures


def evaluer_reponses(questions: list[dict]) -> tuple[dict[str, float], list[dict]]:
    """Citations exactes : part des réponses dont au moins une source est un article attendu."""
    lignes = []
    for i, q in enumerate(questions, 1):
        print(f"\rRéponses {i}/{len(questions)}", end="", flush=True)
        debut = time.perf_counter()
        r = service.ask(q["question"], 5)
        lignes.append({**q, **r, "secondes": round(time.perf_counter() - debut, 1)})
    print()
    corpus = [l for l in lignes if l["articles"]]
    repondues = [l for l in corpus if l["sources"]]
    hors = [l for l in lignes if not l["articles"]]
    m = {"temps_median_s": statistics.median(l["secondes"] for l in lignes)}
    if corpus:
        m["taux_de_reponse"] = len(repondues) / len(corpus)
    if repondues:
        m["citations_exactes"] = statistics.mean(
            any(cle(s["document"], s["article"]) in l["articles"] for s in l["sources"]) for l in repondues)
    if hors:
        m["abstention_correcte"] = statistics.mean(not l["sources"] for l in hors)
    return m, lignes


def evaluer_ragas(lignes: list[dict]) -> dict[str, float]:
    """Fidélité et pertinence des réponses données (les abstentions ne sont pas notées)."""
    from openai import AsyncOpenAI
    from ragas.embeddings.base import BaseRagasEmbedding
    from ragas.llms import llm_factory
    from ragas.metrics.collections import AnswerRelevancy, Faithfulness

    class Bge(BaseRagasEmbedding):
        def embed_text(self, text, **k):
            return index.encoder([text])[0]

        async def aembed_text(self, text, **k):
            return self.embed_text(text)

    url, modele, cle_api = llm.fournisseurs()[0]
    juge = llm_factory(modele, client=AsyncOpenAI(base_url=url, api_key=cle_api), max_tokens=4096)
    metriques = {"faithfulness": Faithfulness(llm=juge), "relevancy": AnswerRelevancy(llm=juge, embeddings=Bge())}
    notes: dict[str, list[float]] = {k: [] for k in metriques}

    async def noter() -> None:
        for i, l in enumerate(lignes, 1):
            print(f"\rRAGAS {i}/{len(lignes)}", end="", flush=True)
            # Texte complet des articles cités, pas seulement l'extrait affiché.
            contextes = [p["texte"] for p in service.trouver_passages(l["question"], 5)]
            donnees = {"user_input": l["question"], "response": l["answer"]}
            for nom, metrique in metriques.items():
                extra = {"retrieved_contexts": contextes} if nom == "faithfulness" else {}
                try:
                    valeur = (await metrique.ascore(**donnees, **extra)).value
                except Exception as e:  # réponse du juge illisible : question ignorée et comptée
                    print(f"\n  {nom} non noté ({type(e).__name__}) : {l['question']}")
                    continue
                if valeur == valeur:  # RAGAS renvoie NaN s'il n'a rien pu extraire
                    notes[nom].append(valeur)

    asyncio.run(noter())
    print()
    for nom, valeurs in notes.items():
        print(f"{nom} : {len(valeurs)}/{len(lignes)} réponses notées par {modele}")
    return {k: statistics.mean(v) for k, v in notes.items() if v}


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--reponses", action="store_true")
    a.add_argument("--ragas", action="store_true")
    a.add_argument("--limite", type=int)
    args = a.parse_args()
    if args.ragas and not args.reponses:
        a.error("--ragas demande aussi --reponses")

    import mlflow

    mlflow.set_tracking_uri(os.environ.get("MLFLOW_TRACKING_URI", f"sqlite:///{config.DONNEES / 'mlflow.db'}"))
    mlflow.set_experiment("assistant-rag")
    questions = [json.loads(l) for l in QUESTIONS.read_text(encoding="utf-8").splitlines()]
    if args.limite:  # réparties sur tout le fichier, pour garder les trois types de questions
        questions = questions[:: max(1, len(questions) // args.limite)][: args.limite]
    indexer_approche_a()
    mesures = evaluer_recherche(questions)
    lignes = []
    if args.reponses:
        m, lignes = evaluer_reponses(questions)
        mesures[VARIANTES[-1]].update(m)
        repondues = [l for l in lignes if l["sources"]]
        if args.ragas and repondues:
            mesures[VARIANTES[-1]].update(evaluer_ragas(repondues))

    for v, m in mesures.items():
        with mlflow.start_run(run_name=v):
            mlflow.log_params({"embedding": config.MODELE_EMBEDDING, "k": 5, "nb_questions": len(questions),
                               "corpus": corpus_admin.status()["corpus_version"]})
            if v == VARIANTES[-1]:
                mlflow.log_params({"reranker": config.MODELE_RERANKER, "candidats": config.CANDIDATS,
                                   "seuil": config.SEUIL_ABSTENTION, "llm": llm.fournisseurs()[0][1]})
                if lignes:
                    mlflow.log_dict(lignes, "reponses.json")
            mlflow.log_metrics(m)
        print(f"{v:22}", "  ".join(f"{k}={x:.2f}" for k, x in m.items()))
    if not args.limite:  # l'écran Corpus n'affiche que des mesures complètes
        chemin = config.DONNEES / "qualite.json"
        anciennes = json.loads(chemin.read_text(encoding="utf-8")) if chemin.exists() else {}
        chemin.write_text(json.dumps({**anciennes, **mesures[VARIANTES[-1]]}, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()

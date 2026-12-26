"""Mesure l'assistant sur les 50 questions et enregistre les résultats dans MLflow.

  python -m eval.evaluer                  recherche : approche A, puis chaque amélioration de B (sans LLM)
  python -m eval.evaluer --reponses       + réponses du LLM : citations, abstention, temps
  python -m eval.evaluer --reponses --ragas    + fidélité et pertinence (RAGAS, LLM utilisé comme juge)
  --limite 10                             seulement 10 questions, pour un essai rapide
  --juge-fidelite X --juge-pertinence Y   LLM qui notent, sur la même API (par défaut, celui qui répond)
  --pause 12                              secondes entre deux questions, si l'API limite les tokens par minute
  --reprendre                             garde les réponses de data/reponses.json et ne note que ce qui manque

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
STRICTNESS = 2  # questions générées par réponse pour la pertinence (3 par défaut dans RAGAS)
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


def repondre(questions: list[dict], pause: float) -> list[dict]:
    lignes = []
    for i, q in enumerate(questions, 1):
        print(f"\rRéponses {i}/{len(questions)}", end="", flush=True)
        debut = time.perf_counter()
        r = service.ask(q["question"], 5)
        lignes.append({**q, **r, "secondes": round(time.perf_counter() - debut, 1)})
        time.sleep(pause)  # hors de la mesure du temps
    print()
    return lignes


def mesurer_reponses(lignes: list[dict]) -> dict[str, float]:
    """Citations exactes : part des réponses dont au moins une source est un article attendu."""
    corpus = [l for l in lignes if l["articles"]]
    repondues = [l for l in corpus if l["sources"]]
    hors = [l for l in lignes if not l["articles"]]
    temps = [l["secondes"] for l in lignes if l["sources"]] or [0]  # une abstention n'appelle souvent pas le LLM
    m = {"temps_moyen_s": statistics.mean(temps), "temps_median_s": statistics.median(temps)}
    if corpus:
        m["taux_de_reponse"] = len(repondues) / len(corpus)
    if repondues:
        m["citations_exactes"] = statistics.mean(
            any(cle(s["document"], s["article"]) in l["articles"] for s in l["sources"]) for l in repondues)
    if hors:
        m["abstention_correcte"] = statistics.mean(not l["sources"] for l in hors)
        print(f"Abstentions correctes : {sum(not l['sources'] for l in hors)}/{len(hors)}")
    return m


def evaluer_ragas(lignes: list[dict], juges: dict[str, str]) -> dict[str, float]:
    """Fidélité et pertinence des réponses données (les abstentions ne sont pas notées).

    Chaque note est gardée dans data/ragas.json : si la limite de l'API est atteinte, --reprendre continue."""
    from openai import AsyncOpenAI
    from ragas.embeddings.base import BaseRagasEmbedding
    from ragas.llms import llm_factory
    from ragas.metrics.collections import AnswerRelevancy, Faithfulness

    class Bge(BaseRagasEmbedding):
        def embed_text(self, text, **k):
            return index.encoder([text])[0]

        async def aembed_text(self, text, **k):
            return self.embed_text(text)

    chemin = config.DONNEES / "ragas.json"
    notes = json.loads(chemin.read_text(encoding="utf-8")) if chemin.exists() else {}
    cles = {nom: [f"{nom} | {juge} | {l['question']} | {l['answer']}" for l in lignes] for nom, juge in juges.items()}

    async def noter(nom: str) -> None:
        url, _, cle_api = llm.fournisseurs()[0]
        juge = llm_factory(juges[nom], client=AsyncOpenAI(base_url=url, api_key=cle_api, max_retries=10), max_tokens=4096)
        metrique = (Faithfulness(llm=juge) if nom == "faithfulness"
                    else AnswerRelevancy(llm=juge, embeddings=Bge(), strictness=STRICTNESS))
        echecs = 0
        for l, c in zip(lignes, cles[nom]):
            if c in notes:
                continue
            donnees = {"user_input": l["question"], "response": l["answer"]}
            if nom == "faithfulness":  # texte complet des articles, pas seulement l'extrait affiché
                donnees["retrieved_contexts"] = [p["texte"] for p in service.trouver_passages(l["question"], 5)]
            try:
                valeur = float((await metrique.ascore(**donnees)).value)
            except Exception as e:  # juge illisible ou limite atteinte : question non notée, et comptée
                print(f"  {nom} non noté ({type(e).__name__}) : {l['question']}", flush=True)
                echecs += 1
                if echecs == 3:
                    print(f"  {nom} : arrêt après 3 échecs de suite, relancer plus tard avec --reprendre", flush=True)
                    return
                continue
            echecs = 0
            notes[c] = valeur if valeur == valeur else None  # NaN : RAGAS n'a rien pu extraire
            chemin.write_text(json.dumps(notes, ensure_ascii=False, indent=1), encoding="utf-8")
            print(f"  {nom} {valeur:.2f} : {l['question']}", flush=True)

    async def tout() -> None:
        await asyncio.gather(*(noter(nom) for nom in juges))

    asyncio.run(tout())
    mesures = {}
    for nom in juges:
        valeurs = [notes[c] for c in cles[nom] if notes.get(c) is not None]
        print(f"{nom} : {len(valeurs)}/{len(lignes)} réponses notées par {juges[nom]}")
        if valeurs:
            mesures |= {nom: statistics.mean(valeurs), f"{nom}_nb_notees": len(valeurs)}
    return mesures


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--reponses", action="store_true")
    a.add_argument("--ragas", action="store_true")
    a.add_argument("--limite", type=int)
    a.add_argument("--juge-fidelite")
    a.add_argument("--juge-pertinence")
    a.add_argument("--pause", type=float, default=1.5)
    a.add_argument("--reprendre", action="store_true")
    args = a.parse_args()
    if args.ragas and not args.reponses:
        a.error("--ragas demande aussi --reponses")

    import mlflow

    mlflow.set_tracking_uri(os.environ.get("MLFLOW_TRACKING_URI", f"sqlite:///{config.DONNEES / 'mlflow.db'}"))
    mlflow.set_experiment("assistant-rag")
    # Un seul LLM pour toute la mesure : pas de passage discret à Ollama si l'API échoue.
    fournisseur = llm.fournisseurs()[0]
    llm.fournisseurs = lambda: [fournisseur]
    config.LLM_ESSAIS = 8
    juges = {"faithfulness": args.juge_fidelite or fournisseur[1], "relevancy": args.juge_pertinence or fournisseur[1]}
    questions = [json.loads(l) for l in QUESTIONS.read_text(encoding="utf-8").splitlines()]
    if args.limite:  # réparties sur tout le fichier, pour garder les trois types de questions
        questions = questions[:: max(1, len(questions) // args.limite)][: args.limite]
    indexer_approche_a()
    mesures = evaluer_recherche(questions)
    lignes = []
    if args.reponses:
        chemin = config.DONNEES / "reponses.json"
        if args.reprendre and chemin.exists():
            lignes = json.loads(chemin.read_text(encoding="utf-8"))
        else:
            lignes = repondre(questions, args.pause)
            chemin.write_text(json.dumps(lignes, ensure_ascii=False, indent=1), encoding="utf-8")
        mesures[VARIANTES[-1]].update(mesurer_reponses(lignes))
        repondues = [l for l in lignes if l["sources"]]
        if args.ragas and repondues:
            mesures[VARIANTES[-1]].update(evaluer_ragas(repondues, juges))

    for v, m in mesures.items():
        with mlflow.start_run(run_name=v):
            mlflow.log_params({"embedding": config.MODELE_EMBEDDING, "k": 5, "nb_questions": len(questions),
                               "corpus": corpus_admin.status()["corpus_version"]})
            if v == VARIANTES[-1]:
                mlflow.log_params({"reranker": config.MODELE_RERANKER, "candidats": config.CANDIDATS,
                                   "seuil": config.SEUIL_ABSTENTION, "llm": llm.fournisseurs()[0][1]})
                if lignes:
                    if args.ragas:
                        mlflow.log_params({f"juge_{nom}": juge for nom, juge in juges.items()})
                    mlflow.log_dict(lignes, "reponses.json")
            mlflow.log_metrics(m)
        print(f"{v:22}", "  ".join(f"{k}={x:.2f}" for k, x in m.items()))
    if not args.limite:  # l'écran Corpus n'affiche que des mesures complètes
        chemin = config.DONNEES / "qualite.json"
        anciennes = json.loads(chemin.read_text(encoding="utf-8")) if chemin.exists() else {}
        chemin.write_text(json.dumps({**anciennes, **mesures[VARIANTES[-1]]}, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()

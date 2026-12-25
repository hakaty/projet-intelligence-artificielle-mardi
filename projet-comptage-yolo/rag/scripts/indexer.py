"""Indexe tous les fichiers de corpus/pdf/ dans Qdrant.   python -m scripts.indexer"""
import sys
import time

from assistant import corpus_admin

if __name__ == "__main__":
    debut = time.perf_counter()
    corpus_admin.reindex()
    while (etat := corpus_admin.status())["state"] == "running":
        print(f"\r{etat['step']} {etat['processed']}/{etat['total']}   ", end="", flush=True)
        time.sleep(1)
    print()
    if etat["error"]:
        sys.exit(f"Échec : {etat['error']}")
    for d in corpus_admin.list_documents():
        print(f"{d['status']:8} {d['passages']:5} passages  {d['name']}  {d['error'] or ''}")
    print(f"Corpus {etat['corpus_version']} prêt en {time.perf_counter() - debut:.0f} s")

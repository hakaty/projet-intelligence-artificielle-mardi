"""Contrat entre l'assistant RAG (Membre 4 · El Mehdi) et l'API (Membre 2 · Malak).

À écrire (cahier des charges : BE11, section 7) :

    def ask(question: str, top_k: int) -> dict:
        '''Recherche hybride (BGE-M3 + BM25, Qdrant, RRF) -> reranker -> LLM.
        Renvoie {"answer": "... [1] ... [2]",
                 "sources": [{"document": "Loi 52-05", "article": "Art. 64",
                              "excerpt": "...", "score": 0.82}]}
        Pas de source assez pertinente -> réponse d'abstention, sources = [].'''

Format exact : RagAskOut dans backend/app/api/schemas.py.
"""

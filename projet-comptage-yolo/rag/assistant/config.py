"""Réglages de l'assistant. Chaque valeur peut être changée par une variable d'environnement."""
import os
from pathlib import Path

RAG = Path(__file__).resolve().parent.parent

CORPUS = Path(os.environ.get("RAG_CORPUS_DIR", RAG / "corpus" / "pdf"))
DONNEES = Path(os.environ.get("RAG_DATA_DIR", RAG / "data"))  # registre et mesures, hors Git

QDRANT_URL = os.environ.get("QDRANT_URL", "http://localhost:6333")
COLLECTION = "code_route"  # alias vers la dernière version indexée : code_route_v1, v2...

# BAAI/bge-m3 et BAAI/bge-reranker-v2-m3, convertis en ONNX int8 : environ 570 Mo chacun au lieu de 2,3 Go
MODELE_EMBEDDING = "Xenova/bge-m3"
MODELE_RERANKER = "onnx-community/bge-reranker-v2-m3-ONNX"
THREADS = int(os.environ.get("RAG_THREADS", str(max(1, (os.cpu_count() or 2) // 2))))  # cœurs physiques
CANDIDATS = int(os.environ.get("RAG_CANDIDATS", "10"))  # passages donnés au reranker (20 : deux fois plus lent)
# Sur les 50 questions, 0.35 refuse 6 bonnes questions sur 40 ; 0.10 en refuse 2 et arrête encore 9 questions
# hors corpus sur 10. Le LLM peut aussi s'abstenir : c'est le second filtre.
SEUIL_ABSTENTION = float(os.environ.get("RAG_SEUIL", "0.10"))

# LLM : toute API compatible OpenAI (Mistral par défaut), puis Ollama en local si elle échoue.
LLM_URL = os.environ.get("LLM_BASE_URL", "https://api.mistral.ai/v1")
LLM_MODELE = os.environ.get("LLM_MODEL", "mistral-small-latest")
LLM_ESSAIS = 3  # une API gratuite limite les requêtes par seconde (429) : on attend puis on réessaie
OLLAMA_URL = os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434/v1")
OLLAMA_MODELE = os.environ.get("OLLAMA_MODEL", "qwen2.5:3b")

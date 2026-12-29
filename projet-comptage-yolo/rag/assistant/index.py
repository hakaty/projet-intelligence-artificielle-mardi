"""Recherche hybride dans Qdrant : BGE-M3 (sens) + BM25 (mots exacts), fusion RRF, puis reranker."""
import re
import threading
import unicodedata
import zlib
from collections import Counter
from collections.abc import Callable
from functools import lru_cache

from . import config
from .decoupage import Passage
from .erreurs import indisponible

_verrou = threading.Lock()  # chargement et calcul : un seul à la fois, sinon les threads se gênent sur CPU

_VIDES = set(
    ["a", "à", "au", "aux", "avec", "ce", "ces", "cet", "cette", "ci", "d", "dans", "de", "des", "du", "elle", "elles", "en", "est", "et", "etre", "être", "eux", "il", "ils", "j", "je", "l", "la", "le", "les", "leur", "leurs", "lui", "ma", "mais", "me", "mes", "mon", "n", "ne", "nos", "notre", "nous", "on", "ou", "où", "par", "pas", "pour", "qu", "que", "quel", "quelle", "quelles", "quels", "qui", "quoi", "s", "sa", "sans", "se", "ses", "si", "son", "sont", "sur", "t", "ta", "te", "tes", "ton", "tu", "un", "une", "vos", "votre", "vous", "y"]
)

# Langage courant -> vocabulaire officiel du Code de la route. Ajouté à la REQUÊTE seulement
# (jamais au corpus ni à l'indexation) : « rond-point » n'apparaît jamais dans le corpus,
# seulement « carrefour à sens giratoire » — sans l'expansion, le reranker note l'article
# pertinent (Décret 2-10-420, Art. 37) à 0.05 (abstention), avec à 0.99 (voir rag/eval : sur
# les 50 questions, aucune régression de recall@5/MRR). Voir _etendre().
# D'autres synonymes évidents (« poids lourd », « feu rouge ») ont été mesurés puis écartés :
# soit déjà bien retrouvés sans expansion, soit une régression (« feu rouge » tire la
# recherche vers les articles qui décrivent le signal plutôt que celui qui fixe l'amende).
SYNONYMES_REQUETE = {
    "rond-point": "carrefour à sens giratoire, giratoire",
}


def _etendre(question: str) -> str:
    """Ajoute le vocabulaire officiel correspondant à chaque synonyme courant trouvé dans la requête."""
    minuscule = question.lower()
    ajouts = [officiel for familier, officiel in SYNONYMES_REQUETE.items() if familier in minuscule]
    return f"{question} {' '.join(ajouts)}" if ajouts else question


# --- Modèles -----------------------------------------------------------------

class _Modele:
    """Un modèle ONNX int8 et son découpeur de texte. Sans PyTorch : plus léger et plus rapide sur CPU."""

    def __init__(self, depot: str, longueur_max: int):
        import onnxruntime as ort
        from huggingface_hub import hf_hub_download
        from tokenizers import Tokenizer

        options = ort.SessionOptions()
        options.intra_op_num_threads = config.THREADS
        self.session = ort.InferenceSession(hf_hub_download(depot, "onnx/model_int8.onnx"), options,
                                            providers=["CPUExecutionProvider"])
        self.decoupeur = Tokenizer.from_file(hf_hub_download(depot, "tokenizer.json"))
        self.decoupeur.enable_truncation(longueur_max)

    def __call__(self, textes: list):
        """Première sortie du modèle pour chaque texte (ou couple de textes), dans l'ordre reçu."""
        import numpy as np

        # Un texte à la fois : sur CPU, c'est plus rapide que des lots complétés à la même longueur
        # (mesuré : 12 s au lieu de 22 s pour 20 passages).
        sorties = []
        for texte in textes:
            code = self.decoupeur.encode(*texte) if isinstance(texte, tuple) else self.decoupeur.encode(texte)
            resultat = self.session.run(None, {
                "input_ids": np.array([code.ids], dtype=np.int64),
                "attention_mask": np.array([code.attention_mask], dtype=np.int64),
            })[0]
            sorties.append(resultat[0, 0])  # BGE-M3 : vecteur du premier token ; reranker : la note
        return np.array(sorties)


@lru_cache(maxsize=1)
def _embedding() -> _Modele:
    return _Modele(config.MODELE_EMBEDDING, 1024)


@lru_cache(maxsize=1)
def _reranker() -> _Modele:
    return _Modele(config.MODELE_RERANKER, 512)


def encoder(textes: list[str]) -> list[list[float]]:
    """Vecteurs BGE-M3 (1024 valeurs, normalisés)."""
    import numpy as np

    with _verrou:
        v = _embedding()(textes)
    return (v / np.linalg.norm(v, axis=1, keepdims=True)).tolist()


def noter(question: str, textes: list[str]) -> list[float]:
    """Pertinence de chaque texte pour la question, entre 0 et 1 (sigmoïde du reranker)."""
    import numpy as np

    with _verrou:
        notes = _reranker()([(question, t) for t in textes])
    return (1 / (1 + np.exp(-notes))).tolist()


# --- BM25 --------------------------------------------------------------------

@lru_cache(maxsize=1)
def _racines():
    import snowballstemmer

    return snowballstemmer.stemmer("french")


def mots(texte: str) -> list[str]:
    """Mots utiles, réduits à leur racine et sans accent : « véhicules » -> « vehicul »."""
    texte = re.sub(r"\barticles?\b", "art", texte.lower().replace("’", "'"))
    bruts = [m for m in re.findall(r"[^\W_]+", texte) if m not in _VIDES]
    sans_accent = lambda m: "".join(c for c in unicodedata.normalize("NFD", m) if not unicodedata.combining(c))
    return [sans_accent(_racines().stemWord(m)) for m in bruts]


def _creux(poids: dict[str, float]):
    from qdrant_client.models import SparseVector

    cases: dict[int, float] = {}
    for mot, p in poids.items():
        case = zlib.crc32(mot.encode())  # même mot -> même case, sans vocabulaire à stocker
        cases[case] = cases.get(case, 0) + p
    return SparseVector(indices=list(cases), values=list(cases.values()))


def bm25_passage(texte: str, longueur_moyenne: float, k1: float = 1.2, b: float = 0.75):
    """Partie « fréquence » de BM25. La partie IDF est calculée par Qdrant (Modifier.IDF)."""
    comptes = Counter(mots(texte))
    norme = k1 * (1 - b + b * sum(comptes.values()) / longueur_moyenne)
    return _creux({m: n * (k1 + 1) / (n + norme) for m, n in comptes.items()})


# --- Qdrant ------------------------------------------------------------------

@lru_cache(maxsize=1)
def client():
    from qdrant_client import QdrantClient

    return QdrantClient(url=config.QDRANT_URL, timeout=30)


def version_active() -> str | None:
    """Collection vers laquelle pointe l'alias « code_route », ou None si rien n'est indexé."""
    from qdrant_client.http.exceptions import ApiException

    try:
        alias = client().get_aliases().aliases
    except (ApiException, OSError) as e:
        raise indisponible("Base Qdrant injoignable") from e
    return next((a.collection_name for a in alias if a.alias_name == config.COLLECTION), None)


def creer_collection(nom: str, passages: list[Passage], infos: list[dict],
                     progression: Callable[[int], None] = lambda n: None) -> None:
    """Encode les passages et les range dans une nouvelle collection."""
    from qdrant_client import models as q

    c = client()
    if c.collection_exists(nom):  # reste d'une indexation interrompue
        c.delete_collection(nom)
    c.create_collection(
        nom,
        vectors_config={"dense": q.VectorParams(size=1024, distance=q.Distance.COSINE)},
        sparse_vectors_config={"bm25": q.SparseVectorParams(modifier=q.Modifier.IDF)},
    )
    moyenne = sum(len(mots(p.a_encoder)) for p in passages) / max(len(passages), 1)
    for debut in range(0, len(passages), 16):
        lot = passages[debut : debut + 16]
        vecteurs = encoder([p.a_encoder for p in lot])
        c.upsert(nom, [
            q.PointStruct(
                id=debut + i,
                vector={"dense": v, "bm25": bm25_passage(p.a_encoder, moyenne)},
                payload={"document": p.document, "article": p.article, "contexte": p.contexte,
                         "texte": p.texte, **infos[debut + i]},
            )
            for i, (p, v) in enumerate(zip(lot, vecteurs))
        ])
        progression(debut + len(lot))


def activer(nom: str) -> None:
    """Bascule l'alias vers la nouvelle collection d'un seul coup, puis supprime l'ancienne."""
    from qdrant_client import models as q

    ancienne = version_active()
    actions = [q.DeleteAliasOperation(delete_alias=q.DeleteAlias(alias_name=config.COLLECTION))] if ancienne else []
    actions.append(q.CreateAliasOperation(
        create_alias=q.CreateAlias(collection_name=nom, alias_name=config.COLLECTION)))
    client().update_collection_aliases(actions)
    if ancienne and ancienne != nom:
        client().delete_collection(ancienne)


def rechercher(question: str, limite: int = config.CANDIDATS, hybride: bool = True,
               collection: str = config.COLLECTION) -> list[dict]:
    """Les passages les plus proches. hybride=False : vecteurs seuls (approche A)."""
    from qdrant_client import models as q

    question = _etendre(question)
    dense = encoder([question])[0]
    if hybride:
        reponse = client().query_points(
            collection,
            prefetch=[
                q.Prefetch(query=dense, using="dense", limit=limite),
                q.Prefetch(query=_creux(dict.fromkeys(mots(question), 1.0)), using="bm25", limit=limite),
            ],
            query=q.FusionQuery(fusion=q.Fusion.RRF),
            limit=limite,
        )
    else:
        reponse = client().query_points(collection, query=dense, using="dense", limit=limite)
    return [{**p.payload, "score": p.score} for p in reponse.points]


def reclasser(question: str, passages: list[dict]) -> list[dict]:
    """Trie les passages avec le reranker ; « score » devient sa note entre 0 et 1."""
    if not passages:
        return []
    notes = noter(_etendre(question), [f"{p['contexte']}\n{p['texte']}" for p in passages])
    return sorted(({**p, "score": n} for p, n in zip(passages, notes)), key=lambda p: -p["score"])

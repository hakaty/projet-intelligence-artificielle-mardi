"""Gestion du corpus pour l'écran Administration -> Corpus (UC11).

Les fichiers sont dans corpus/pdf/, leur état dans data/registre.json (hors Git).
Ajouter ou supprimer un document ne relance pas l'indexation : appeler ensuite reindex().
"""
import json
import logging
import re
import shutil
import threading
import unicodedata
from datetime import UTC, datetime
from pathlib import Path

from . import config, index
from .decoupage import EXTENSIONS, lire_fichier, par_article

journal = logging.getLogger(__name__)
TAILLE_MAX_OCTETS = 30 * 1024 * 1024
_verrou = threading.RLock()
_REPOS = {"state": "idle", "processed": 0, "total": 0, "step": None, "error": None}
_etat = dict(_REPOS)


def _maintenant() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


def _lire(chemin: Path, defaut: dict) -> dict:
    return json.loads(chemin.read_text(encoding="utf-8")) if chemin.exists() else defaut


def _registre() -> dict:
    """État enregistré, complété par les fichiers déposés à la main dans corpus/pdf/."""
    r = _lire(config.DONNEES / "registre.json", {"version": 0, "last_indexed_at": None, "documents": {}})
    connus = _lire(config.RAG / "corpus" / "sources.json", {})
    fichiers = sorted(f for f in config.CORPUS.glob("*") if f.suffix.lower() in EXTENSIONS)
    r["documents"] = {i: d for i, d in r["documents"].items() if (config.CORPUS / d["file"]).exists()}
    suivis = {d["file"] for d in r["documents"].values()}
    for f in fichiers:
        if f.name not in suivis:
            infos = connus.get(f.stem, {})
            ident = f.stem if f.stem not in r["documents"] else f.name
            r["documents"][ident] = _fiche(f.name, infos.get("name", f.stem), infos.get("source", "Ajout manuel"),
                                           infos.get("document"))
    return r


def _fiche(fichier: str, nom: str, source: str, document: str | None = None) -> dict:
    return {"file": fichier, "name": nom, "document": document or nom, "source": source, "passages": 0,
            "added_at": datetime.now().date().isoformat(), "status": "pending", "error": None}


def _enregistrer(r: dict) -> None:
    config.DONNEES.mkdir(parents=True, exist_ok=True)
    provisoire = config.DONNEES / "registre.tmp"
    provisoire.write_text(json.dumps(r, ensure_ascii=False, indent=2), encoding="utf-8")
    provisoire.replace(config.DONNEES / "registre.json")  # jamais de fichier à moitié écrit


def _public(ident: str, d: dict) -> dict:
    return {"id": ident, **{k: d[k] for k in ("name", "source", "passages", "added_at", "status", "error")}}


def list_documents() -> list[dict]:
    with _verrou:
        return [_public(i, d) for i, d in _registre()["documents"].items()]


def add_document(path: str, name: str) -> dict:
    """Copie le fichier dans le corpus. Lève ValueError si le type ou la taille ne convient pas."""
    origine = Path(path)
    extension = Path(name).suffix.lower() if Path(name).suffix.lower() in EXTENSIONS else origine.suffix.lower()
    if extension not in EXTENSIONS:
        raise ValueError("Formats acceptés : PDF, Markdown ou texte")
    if not 0 < origine.stat().st_size <= TAILLE_MAX_OCTETS:
        raise ValueError("Fichier vide ou de plus de 30 Mo")
    titre = name.removesuffix(Path(name).suffix) if Path(name).suffix.lower() in EXTENSIONS else name
    ascii_ = unicodedata.normalize("NFD", titre).encode("ascii", "ignore").decode().lower()
    base = re.sub(r"[^a-z0-9]+", "-", ascii_).strip("-")[:60] or "document"
    with _verrou:
        r = _registre()
        ident, n = base, 2
        while ident in r["documents"] or any(config.CORPUS.glob(f"{ident}.*")):
            ident, n = f"{base}-{n}", n + 1
        config.CORPUS.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(origine, config.CORPUS / f"{ident}{extension}")
        r["documents"][ident] = _fiche(f"{ident}{extension}", titre.strip() or ident, "Ajout manuel")
        _enregistrer(r)
        return _public(ident, r["documents"][ident])


def delete_document(doc_id: str) -> None:
    """Supprime le fichier et ses passages. Lève KeyError si l'identifiant est inconnu."""
    with _verrou:
        if _etat["state"] == "running":
            raise RuntimeError("Réindexation en cours : réessayer quand elle est terminée")
        r = _registre()
        fiche = r["documents"].pop(doc_id)
        if fiche["passages"] and index.version_active():
            from qdrant_client import models as q

            index.client().delete(config.COLLECTION, points_selector=q.FilterSelector(filter=q.Filter(
                must=[q.FieldCondition(key="doc_id", match=q.MatchValue(value=doc_id))])))
        (config.CORPUS / fiche["file"]).unlink(missing_ok=True)
        _enregistrer(r)


def reindex(attendre: bool = False) -> dict:
    """Lance la réindexation en tâche de fond. L'ancien index répond jusqu'à la fin."""
    with _verrou:
        if _etat["state"] == "running":
            return status()
        _etat.update(_REPOS, state="running", step="extraction")
    tache = threading.Thread(target=_reindexer, daemon=True)
    tache.start()
    if attendre:
        tache.join()
    return status()


def _reindexer() -> None:
    try:
        with _verrou:
            documents = _registre()["documents"]
        pages, resultats = {}, {}
        for ident, d in documents.items():
            try:
                pages[ident] = lire_fichier(config.CORPUS / d["file"])
            except (ValueError, OSError) as e:
                resultats[ident] = {"status": "error", "error": str(e), "passages": 0}
        _etat["step"] = "chunking"
        passages, infos = [], []
        for ident, p in pages.items():
            morceaux = par_article(documents[ident]["document"], p)
            passages += morceaux
            infos += [{"doc_id": ident}] * len(morceaux)
            resultats[ident] = {"status": "indexed", "error": None, "passages": len(morceaux)}
        if not passages:
            raise ValueError("Aucun document lisible dans corpus/pdf/")
        _etat.update(step="encoding", total=len(passages))
        active = index.version_active()
        version = max(_registre()["version"], int(active.rsplit("_v", 1)[1]) if active else 0) + 1
        nom = f"{config.COLLECTION}_v{version}"
        index.creer_collection(nom, passages, infos, lambda n: _etat.update(processed=n))
        _etat["step"] = "indexing"
        with _verrou:
            index.activer(nom)
            r = _registre()  # relu : un document a pu être ajouté entre-temps, il reste « pending »
            for ident, valeurs in resultats.items():
                if ident in r["documents"]:
                    r["documents"][ident].update(valeurs)
            r.update(version=version, last_indexed_at=_maintenant())
            _enregistrer(r)
        _etat.update(_REPOS)
    except Exception as e:  # tâche de fond : l'erreur doit rester visible dans status()
        journal.exception("Réindexation interrompue")
        _etat.update(_REPOS, error=str(e) or type(e).__name__)


def status() -> dict:
    with _verrou:
        r = _registre()
        return {**_etat, "corpus_version": f"v{r['version']}" if r["version"] else None,
                "last_indexed_at": r["last_indexed_at"]}


def quality() -> dict:
    """Dernières mesures écrites par eval/evaluer.py (None tant qu'une mesure n'a pas été faite)."""
    mesures = _lire(config.DONNEES / "qualite.json", {})
    return {**{k: mesures.get(k) for k in ("recall_at_5", "mrr", "faithfulness", "relevancy")},
            "abstention_threshold": config.SEUIL_ABSTENTION}

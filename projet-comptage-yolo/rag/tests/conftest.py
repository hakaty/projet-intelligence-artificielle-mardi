"""Les tests n'utilisent ni modèle, ni Qdrant installé, ni réseau, ni vraie clé."""
import hashlib

import pytest

from assistant import cameras, config, corpus_admin, index


@pytest.fixture(autouse=True)
def isole(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "CORPUS", tmp_path / "pdf")
    monkeypatch.setattr(config, "DONNEES", tmp_path / "data")
    monkeypatch.setattr(corpus_admin, "_etat", dict(corpus_admin._REPOS))
    monkeypatch.setattr(cameras, "_cache", {"heure": 0.0, "cameras": [], "source": None})
    cameras._appels.clear()
    for variable in ("NY511_API_KEY", "LLM_API_KEY"):
        monkeypatch.delenv(variable, raising=False)
    config.CORPUS.mkdir()


@pytest.fixture
def qdrant(monkeypatch):
    """Vrai moteur Qdrant en mémoire ; seuls les modèles sont remplacés par des calculs simples."""
    from qdrant_client import QdrantClient

    base = QdrantClient(":memory:")

    def encoder(textes):
        vecteurs = []
        for t in textes:
            v = [0.001] * 1024
            for m in index.mots(t):
                v[int(hashlib.md5(m.encode()).hexdigest(), 16) % 1024] += 1.0
            vecteurs.append(v)
        return vecteurs

    def noter(question, textes):
        q = set(index.mots(question))
        return [len(q & set(index.mots(t))) / max(len(q), 1) for t in textes]

    monkeypatch.setattr(index, "client", lambda: base)
    monkeypatch.setattr(index, "encoder", encoder)
    monkeypatch.setattr(index, "noter", noter)
    return base


@pytest.fixture
def corpus(qdrant):
    (config.CORPUS / "decret-2-10-420.md").write_text(
        "Titre 1 : Vitesse\n"
        "Article 1\nDans la traversée des agglomérations, la vitesse est limitée à 60 kilomètres à l'heure.\n"
        "Article 2\nSur autoroute, la vitesse maximale est fixée à 120 kilomètres à l'heure.\n"
        "Titre 2 : Équipement\n"
        "Article 3\nLe port du casque homologué est obligatoire pour les motocyclistes.\n", encoding="utf-8")
    etat = corpus_admin.reindex(attendre=True)
    assert etat["error"] is None

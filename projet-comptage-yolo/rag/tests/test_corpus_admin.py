import pytest

from assistant import config, corpus_admin, index


def test_cycle_ajout_indexation_suppression(corpus, tmp_path):
    source = tmp_path / "envoi.tmp"
    source.write_text("Article 1\nLe tramway a toujours la priorité sur les autres véhicules.", encoding="utf-8")
    doc = corpus_admin.add_document(str(source), "Guide Tramway été.md")
    assert set(doc) == {"id", "name", "source", "passages", "added_at", "status", "error"}
    assert (doc["id"], doc["name"], doc["status"]) == ("guide-tramway-ete", "Guide Tramway été", "pending")

    etat = corpus_admin.reindex(attendre=True)
    assert (etat["state"], etat["corpus_version"], etat["error"]) == ("idle", "v2", None)
    assert etat["last_indexed_at"]
    assert [d["status"] for d in corpus_admin.list_documents()] == ["indexed", "indexed"]
    assert index.rechercher("priorité du tramway")[0]["doc_id"] == doc["id"]
    assert len(index.client().get_collections().collections) == 1  # l'ancienne version est supprimée

    corpus_admin.delete_document(doc["id"])
    assert [d["id"] for d in corpus_admin.list_documents()] == ["decret-2-10-420"]
    assert all(p["doc_id"] != doc["id"] for p in index.rechercher("priorité du tramway"))


def test_nom_dangereux_et_doublon_restent_dans_le_corpus(tmp_path):
    source = tmp_path / "a.txt"
    source.write_text("texte", encoding="utf-8")
    ids = [corpus_admin.add_document(str(source), "../../etc/passwd")["id"] for _ in range(2)]
    assert ids == ["etc-passwd", "etc-passwd-2"]
    assert len(list(config.CORPUS.iterdir())) == 2


def test_type_refuse_et_identifiant_inconnu(tmp_path):
    source = tmp_path / "a.exe"
    source.write_bytes(b"x")
    with pytest.raises(ValueError):
        corpus_admin.add_document(str(source), "a.exe")
    with pytest.raises(KeyError):
        corpus_admin.delete_document("inconnu")


def test_un_document_illisible_ne_bloque_pas_les_autres(corpus):
    (config.CORPUS / "scan.txt").write_text("", encoding="utf-8")
    assert corpus_admin.reindex(attendre=True)["error"] is None
    etats = {d["id"]: d for d in corpus_admin.list_documents()}
    assert etats["scan"]["status"] == "error" and "scanné" in etats["scan"]["error"]
    assert etats["decret-2-10-420"]["status"] == "indexed"


def test_echec_garde_l_ancien_index(corpus, monkeypatch):
    monkeypatch.setattr(index, "encoder", lambda t: (_ for _ in ()).throw(RuntimeError("mémoire pleine")))
    etat = corpus_admin.reindex(attendre=True)
    assert (etat["state"], etat["error"], etat["corpus_version"]) == ("idle", "mémoire pleine", "v1")
    assert index.version_active() == "code_route_v1"


def test_quality_sans_mesure():
    assert corpus_admin.quality() == {"recall_at_5": None, "mrr": None, "faithfulness": None, "relevancy": None,
                                      "abstention_threshold": config.SEUIL_ABSTENTION}

import re
import sys

import httpx
import pytest
from app.api.schemas import RagAskOut
from app.integrations import IntegrationUnavailable

from assistant import index, llm, service


@pytest.fixture
def repond(monkeypatch):
    """Remplace le LLM par des réponses prévues ; garde les messages reçus."""
    recus = []

    def installer(*reponses):
        suite = iter(reponses)
        monkeypatch.setattr(llm, "discuter", lambda messages: recus.append(messages) or next(suite))
        return recus

    return installer


def test_format_exact_et_citations(corpus, repond):
    repond("La vitesse est limitée à 60 km/h en agglomération [1].")
    r = service.ask("Quelle est la vitesse dans la traversée des agglomérations ?", 5)
    RagAskOut.model_validate(r)
    assert set(r) == {"answer", "sources"}
    assert set(r["sources"][0]) == {"document", "article", "excerpt", "score"}
    assert r["sources"][0]["document"] == "Décret 2-10-420" and r["sources"][0]["article"] == "Art. 1"
    numeros = {int(n) for n in re.findall(r"\[(\d+)\]", r["answer"])}
    assert numeros == set(range(1, len(r["sources"]) + 1))


def test_hors_corpus_abstention_sans_appeler_le_llm(corpus, repond):
    recus = repond()
    assert service.ask("Quel temps fera-t-il demain à Rabat ?", 5) == {"answer": service.ABSTENTION, "sources": []}
    assert recus == []


@pytest.mark.parametrize("reponses", [["ABSTENTION"], ["Réponse sans source."] * 2, ["Source inventée [9]."] * 2, ["[1]"] * 2])
def test_abstention_si_le_llm_ne_prouve_rien(corpus, repond, reponses):
    repond(*reponses)
    assert service.ask("vitesse agglomérations", 5)["sources"] == []


def test_reponse_sans_source_redemandee_une_fois(corpus, repond):
    recus = repond("60 km/h.", "60 km/h [1].")
    assert service.ask("vitesse agglomérations", 5)["answer"] == "60 km/h [1]."
    assert len(recus) == 2


def test_citations_renumerotees_et_inventees_retirees():
    p = [{"id": i} for i in range(1, 5)]
    texte, cites = service.verifier_citations("A [3]. B [1, 3]. C [7]. D [1][1].", p)
    assert texte == "A [1]. B [2][1]. C. D [2][2]."
    assert cites == [{"id": 3}, {"id": 1}]


def test_contexte_de_l_analyse_separe_de_la_recherche(corpus, repond):
    recus = repond("60 km/h [1].")
    service.ask("Contexte : 176 véhicules comptés\nQuestion : vitesse agglomérations", 3)
    envoye = recus[0][1]["content"]
    assert "176 véhicules" in envoye and envoye.endswith("Question : vitesse agglomérations")
    assert service.separer_contexte("vitesse ?") == ("", "vitesse ?")


def test_prechauffer_avale_les_erreurs(monkeypatch, caplog):
    """Ni Qdrant, ni le corpus, ni le réseau : prechauffer() ne doit jamais lever."""
    monkeypatch.setattr(service, "trouver_passages", lambda *a: (_ for _ in ()).throw(RuntimeError("panne")))
    service.prechauffer()  # ne doit pas lever
    assert "chec" in caplog.text  # « Préchauffage de l'assistant : échec... »


def test_prechauffer_fait_une_recherche_factice_sans_llm(corpus, repond):
    recus = repond()
    service.prechauffer()
    assert recus == []  # aucun appel au LLM


def test_corpus_non_indexe(qdrant):
    with pytest.raises(IntegrationUnavailable, match="indexer"):
        service.ask("vitesse ?", 5)


def test_dependance_absente_donne_l_erreur_503_de_l_api(monkeypatch):
    index.client.cache_clear()
    monkeypatch.setitem(sys.modules, "qdrant_client", None)  # comme si le paquet n'était pas installé
    with pytest.raises(IntegrationUnavailable):
        service.ask("vitesse ?", 5)


def test_llm_repli_sur_ollama(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "secret-de-test")
    appels = []

    def post(url, **k):
        appels.append(url)
        requete = httpx.Request("POST", url)
        if "mistral" in url:
            return httpx.Response(500, request=requete)
        return httpx.Response(200, request=requete, json={"choices": [{"message": {"content": " ok "}}]})

    monkeypatch.setattr(httpx, "post", post)
    assert llm.discuter([]) == "ok" and len(appels) == 2


def test_aucun_llm_sans_montrer_la_cle(monkeypatch, caplog):
    monkeypatch.setenv("LLM_API_KEY", "secret-de-test")
    monkeypatch.setattr(httpx, "post", lambda *a, **k: (_ for _ in ()).throw(httpx.ConnectError("x")))
    with pytest.raises(IntegrationUnavailable) as e:
        llm.discuter([])
    assert "secret-de-test" not in str(e.value) + caplog.text


def test_extrait_montre_la_partie_utile():
    texte = "Phrase sans rapport. " * 30 + "La vitesse est de 60 km/h. " + "Autre phrase. " * 30
    assert "vitesse est de 60" in service.extrait(texte, "quelle vitesse ?")
    assert len(service.extrait(texte, "quelle vitesse ?")) <= 283


def test_mots_exacts_pour_bm25():
    assert index.mots("Les véhicules de l’article 85") == index.mots("véhicule art 85")


def test_trop_de_requetes_reessaie_avant_ollama(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "secret-de-test")
    monkeypatch.setattr(llm.time, "sleep", lambda s: None)
    codes = iter([429, 200])
    urls = []

    def post(url, **k):
        urls.append(url)
        return httpx.Response(next(codes), request=httpx.Request("POST", url),
                              json={"choices": [{"message": {"content": "ok"}}]})

    monkeypatch.setattr(httpx, "post", post)
    assert llm.discuter([]) == "ok"
    assert len(urls) == 2 and all("mistral" in u for u in urls)

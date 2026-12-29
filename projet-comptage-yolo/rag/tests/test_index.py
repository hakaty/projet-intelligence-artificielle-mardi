from assistant import index


def test_etendre_ajoute_le_vocabulaire_officiel_du_rond_point():
    etendue = index._etendre("Priorité au rond-point ?")
    assert etendue.startswith("Priorité au rond-point ?")
    assert "giratoire" in etendue


def test_etendre_insensible_a_la_casse():
    assert "giratoire" in index._etendre("ROND-POINT, qui passe ?")


def test_etendre_laisse_les_autres_requetes_inchangees():
    assert index._etendre("Quelle est la vitesse en ville ?") == "Quelle est la vitesse en ville ?"


def test_reclasser_applique_etendre_a_la_requete(monkeypatch):
    """reclasser() n'appelle pas Qdrant : la question étendue doit arriver jusqu'au reranker."""
    recu = {}

    def espion(question, textes):
        recu["question"] = question
        return [0.5] * len(textes)

    monkeypatch.setattr(index, "noter", espion)
    index.reclasser("Priorité au rond-point ?", [{"contexte": "", "texte": "x"}])
    assert "giratoire" in recu["question"]


def test_rechercher_applique_etendre_a_la_requete(corpus, monkeypatch):
    recu = {}
    original = index.encoder

    def espion(textes):
        recu["textes"] = textes
        return original(textes)

    monkeypatch.setattr(index, "encoder", espion)
    index.rechercher("Priorité au rond-point ?", 3)
    assert "giratoire" in recu["textes"][0]

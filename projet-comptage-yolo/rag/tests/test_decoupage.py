import pytest

from assistant.decoupage import TAILLE_MAX, lire_fichier, par_article, taille_fixe


def noms(texte):
    return [p.article for p in par_article("Loi", [texte])]


def test_un_passage_par_article_avec_son_contexte():
    p = par_article("Loi 52-05", ["Titre II\nChapitre 3 : Vitesse\nArticle premier. - Texte un.\nArticle 2\nTexte deux.\nTitre III\nArticle 3\nFin."])
    assert [x.article for x in p] == ["Art. 1", "Art. 2", "Art. 3"]
    assert p[0].contexte == "Loi 52-05 · Titre II · Chapitre 3 : Vitesse · Art. 1"
    assert p[2].contexte == "Loi 52-05 · Titre III · Art. 3"  # le chapitre du titre II est oublié
    assert p[0].texte == "Texte un." and p[1].texte == "Texte deux."


def test_un_renvoi_en_debut_de_ligne_n_est_pas_un_article():
    assert noms("Article 1\nVoir\nArticle 2 de la présente loi.\nArticle 2\nTexte.") == ["Art. 1", "Art. 2"]
    assert noms("Article 1\nCité :\nArticle 85\nTexte.") == ["Art. 1"]  # saut trop grand


def test_articles_bis_et_tirets():
    assert noms("Article 7\nA.\nArticle 7 bis\nB.\nArticle 8-1\nC.") == ["Art. 7", "Art. 7 bis", "Art. 8-1"]


def test_article_long_coupe_sans_perte():
    phrases = [f"Alinéa numéro {i} avec un peu de texte." for i in range(200)]
    p = par_article("Loi", ["Article 1\n" + "\n".join(phrases)])
    assert len(p) > 1 and all(len(x.texte) <= TAILLE_MAX and x.article == "Art. 1" for x in p)
    assert "\n".join(x.texte for x in p).splitlines() == phrases


def test_document_sans_article_decoupe_par_page():
    assert noms("Conseils de prudence.") == ["Page 1"]


def test_une_longue_ligne_citant_le_bulletin_officiel_est_gardee(tmp_path):
    f = tmp_path / "loi.txt"
    f.write_text("Article 1\nN° 5874 — 7 chaoual 1431 (16-9-2010) 1648\n" + "Texte utile de la loi. " * 10
                 + "N° 5874 — 7 chaoual 1431 suite du texte.", encoding="utf-8")
    texte = par_article("Loi", lire_fichier(f))[0].texte
    assert "suite du texte" in texte and "1648" not in texte


def test_lecture_pdf_et_pdf_sans_texte(tmp_path):
    pymupdf = pytest.importorskip("pymupdf")
    with pymupdf.open() as pdf:
        pdf.new_page().insert_text((72, 72), "Article 1\nLa vitesse est limitée à 60 km/h\ndans la traversée des agglomérations.")
        pdf.save(tmp_path / "ok.pdf")
    with pymupdf.open() as pdf:
        pdf.new_page()
        pdf.save(tmp_path / "scan.pdf")
    assert "60 km/h" in par_article("Loi", lire_fichier(tmp_path / "ok.pdf"))[0].texte
    with pytest.raises(ValueError, match="scanné"):
        lire_fichier(tmp_path / "scan.pdf")
    (tmp_path / "faux.pdf").write_bytes(b"pas un pdf" * 20)
    with pytest.raises(ValueError):
        lire_fichier(tmp_path / "faux.pdf")


def test_taille_fixe_indique_les_articles_touches():
    morceaux = taille_fixe("Loi", ["Article 1\n" + "a " * 80 + "\nArticle 2\n" + "b " * 80], taille=200, chevauchement=20)
    assert morceaux[0][1] == ["Art. 1", "Art. 2"] and morceaux[-1][1] == ["Art. 2"]

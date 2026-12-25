"""Télécharge les deux textes du corpus en Markdown dans corpus/pdf/.

  python -m scripts.telecharger_corpus

Ce sont des copies en ligne, pas les PDF officiels : le Bulletin officiel (sgg.gov.ma) fait foi.
Dès que vous avez les PDF officiels, mettez-les dans corpus/pdf/ à la place de ces fichiers.
"""
import html
import re
import time
from concurrent.futures import ThreadPoolExecutor

import httpx

from assistant.config import CORPUS

LOI = "https://maloi.ma/fr/law/code-route-52-05/article/{}"
NB_ARTICLES_LOI = 318
DECRET = ("https://maroctl.com/routier/code-de-la-route/lois-et-reglements-de-code-de-la-route/"
          "decret-n-2-10-420-regles-de-la-circulation-routiere/")


def en_texte(source: str) -> str:
    source = re.sub(r"(?s)<(script|style).*?</\1>", "", source)
    source = re.sub(r"<(?:br|/p|/div|/li|/h\d|/tr)[^>]*>", "\n", source)
    texte = html.unescape(re.sub(r"<[^>]+>", " ", source))
    return re.sub(r"\s*\n\s*", "\n", re.sub(r"[ \t\u00a0]+", " ", texte)).strip()


def article_loi(page: str) -> str | None:
    if "Texte disponible en arabe uniquement" in page:
        return None
    trouve = re.search(r'(?s)<p class="body-fr"[^>]*>(.*?)</p>', page)
    if not trouve:
        raise ValueError("Mise en page inattendue sur maloi.ma")
    return en_texte(trouve[1])


def texte_decret(page: str) -> str:
    texte = en_texte(page)
    debut = texte.find("Titre 1 : Définitions")
    fin = texte.find("Facebook Twitter", debut)
    if debut < 0 or fin < 0:
        raise ValueError("Mise en page inattendue sur maroctl.com")
    return texte[debut:fin].rsplit("\n", 1)[0]


def main() -> None:
    CORPUS.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=30, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0"}) as client:

        def lire(url: str) -> str:
            reponse = client.get(url)
            reponse.raise_for_status()
            time.sleep(0.4)  # rester discret : 4 lectures en parallèle au plus
            return reponse.text

        (CORPUS / "decret-2-10-420.md").write_text(texte_decret(lire(DECRET)), encoding="utf-8")
        with ThreadPoolExecutor(4) as pool:
            articles = dict(enumerate(
                pool.map(lambda n: article_loi(lire(LOI.format(n))), range(1, NB_ARTICLES_LOI + 1)), 1))
        loi = "\n\n".join(f"Article {n}\n{texte}" for n, texte in articles.items() if texte)
        absents = [n for n, texte in articles.items() if not texte]
        if absents:
            print("Articles de la loi absents (en arabe seulement sur la source) :", absents)
        (CORPUS / "loi-52-05.md").write_text(loi, encoding="utf-8")
    print("Corpus prêt dans", CORPUS)


if __name__ == "__main__":
    main()

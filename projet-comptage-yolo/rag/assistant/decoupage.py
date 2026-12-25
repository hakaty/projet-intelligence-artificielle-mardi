"""Du fichier (PDF, Markdown, texte) aux passages : un passage = un article de loi."""
import re
from dataclasses import dataclass
from pathlib import Path

TAILLE_MAX = 1200  # caractères ; au-delà, l'article est coupé entre deux alinéas
EXTENSIONS = {".pdf", ".md", ".txt"}

_ARTICLE = re.compile(
    r"^[ \t«\"]*(?:#+[ \t]*)?(?:Article|ARTICLE|Art\.)[ \t]+"
    r"(?P<n>premier|PREMIER|1er|\d{1,3})(?P<s>(?:[ \t]*-[ \t]*\d{1,2}\b)|(?:[ \t]+(?:bis|ter|quater)\b))?"
    r"[ \t]*(?P<reste>.*)$"
)
# « Article 85 de la présente loi » en début de ligne est un renvoi, pas un titre.
_RENVOI = re.compile(r"^(?:de|du|des|ci|et|ou|à|est|sont|précité\w*|susvisé\w*|susmentionné\w*|,|;|\))(?!\w)", re.IGNORECASE)
_TITRE = re.compile(r"^[ \t]*(?:#+[ \t]*)?(livre|titre|chapitre|section|sous-section)\b[ \t]+(?:[IVXL\d]+\b|premier|première)", re.IGNORECASE)
_NIVEAUX = ["livre", "titre", "chapitre", "section", "sous-section"]
# En-tête de page du Bulletin officiel. Lignes courtes seulement : une longue ligne est du texte de loi.
_ENTETE_BO = re.compile(r"^(?=.{0,110}$).*(?:BULLETIN OFFICIEL|N° ?\d{4}(?: bis)? ?[-—–] ?\d{1,2} \w+ 14\d\d).*$", re.MULTILINE)


@dataclass
class Passage:
    document: str
    article: str
    contexte: str  # « Loi 52-05 · Titre II · Chapitre 3 · Art. 85 »
    texte: str

    @property
    def a_encoder(self) -> str:
        return f"{self.contexte}\n{self.texte}"


def lire_fichier(chemin: Path) -> list[str]:
    """Texte du fichier, page par page."""
    if chemin.suffix.lower() == ".pdf":
        import pymupdf

        try:
            with pymupdf.open(chemin) as pdf:
                pages = [page.get_text("text", sort=True) for page in pdf]
        except Exception as e:  # PyMuPDF a plusieurs classes d'erreur selon le défaut du fichier
            raise ValueError("PDF illisible") from e
    else:
        pages = [chemin.read_text(encoding="utf-8-sig", errors="replace")]
    if sum(len(p.strip()) for p in pages) < 50:
        raise ValueError("Aucun texte trouvé : PDF scanné ? Le passer d'abord dans un outil d'OCR")
    return [_nettoyer(p) for p in pages]


def _nettoyer(texte: str) -> str:
    texte = _ENTETE_BO.sub("", texte.replace("\u00a0", " ").replace("\u00ad", ""))
    texte = re.sub(r"(\w)-\n(?=[a-zà-ÿ])", r"\1", texte)  # mots coupés en fin de ligne
    return re.sub(r"[ \t]+", " ", texte)


def _couper(texte: str, taille: int) -> list[str]:
    """Regroupe les alinéas jusqu'à la taille voulue, sans jamais dépasser."""
    morceaux, courant = [], ""
    for ligne in (l.strip() for l in texte.splitlines()):
        while len(ligne) > taille:  # un alinéa trop long : couper après une phrase
            fin = max(ligne.rfind(". ", 0, taille), ligne.rfind("; ", 0, taille))
            if fin < taille // 2:
                fin = max(ligne.rfind(" ", 0, taille), taille // 2)
            if courant:
                morceaux.append(courant)
                courant = ""
            morceaux.append(ligne[: fin + 1].strip())
            ligne = ligne[fin + 1 :].strip()
        if courant and len(courant) + len(ligne) + 1 > taille:
            morceaux.append(courant)
            courant = ligne
        elif ligne:
            courant = f"{courant}\n{ligne}" if courant else ligne
    return morceaux + ([courant] if courant else [])


def par_article(document: str, pages: list[str], taille: int = TAILLE_MAX) -> list[Passage]:
    """Un passage par article. Sans article (guide, brochure) : découpage par page."""
    articles: list[tuple[str, str, list[str]]] = []
    titres: dict[str, str] = {}
    lignes: list[str] | None = None
    dernier = 0
    for ligne in "\n".join(pages).splitlines():
        if t := _TITRE.match(ligne):
            niveau = t[1].lower()
            # Un nouveau titre efface les niveaux plus bas.
            titres = {k: v for k, v in titres.items() if _NIVEAUX.index(k) < _NIVEAUX.index(niveau)}
            titres[niveau] = ligne.strip(" #\t")[:120]
            lignes = None if lignes is None else []  # le titre ne fait pas partie de l'article
            continue
        a = _ARTICLE.match(ligne)
        if a and not _RENVOI.match(a["reste"]):
            numero = 1 if a["n"].lower() in ("premier", "1er") else int(a["n"])
            suffixe = re.sub(r"\s", "", a["s"] or "")
            # Les numéros se suivent : un saut arrière ou trop grand est une citation.
            if (dernier < numero <= dernier + 10) or (suffixe and numero == dernier):
                dernier = numero
                nom = f"Art. {numero}{suffixe if suffixe.startswith('-') else ' ' + suffixe if suffixe else ''}"
                lignes = [a["reste"].lstrip(" .:-–—")]
                articles.append((nom, " · ".join([document, *titres.values(), nom]), lignes))
                continue
        if lignes is not None:
            lignes.append(ligne)
            if articles[-1][2] is not lignes:  # texte placé sous un titre, avant l'article suivant
                lignes.clear()
    if not articles:
        return [
            Passage(document, f"Page {n}", f"{document} · Page {n}", m)
            for n, page in enumerate(pages, 1)
            for m in _couper(page, taille)
        ]
    return [Passage(document, nom, contexte, m)
            for nom, contexte, l in articles for m in _couper("\n".join(l), taille)]


def taille_fixe(document: str, pages: list[str], taille: int = 2000, chevauchement: int = 200) -> list[tuple[Passage, list[str]]]:
    """Approche A (référence) : morceaux d'environ 500 tokens, sans tenir compte des articles.

    Renvoie aussi les articles touchés par chaque morceau, pour pouvoir mesurer le rappel.
    """
    texte, bornes = "", []
    for p in par_article(document, pages, taille=10**9):
        bornes.append((len(texte), p.article))
        texte += f"Article {p.article.removeprefix('Art. ')}\n{p.texte}\n"
    sortie = []
    for debut in range(0, len(texte), taille - chevauchement):
        fin = debut + taille
        touches = [nom for i, (d, nom) in enumerate(bornes)
                   if d < fin and (bornes[i + 1][0] if i + 1 < len(bornes) else len(texte)) > debut]
        sortie.append((Passage(document, touches[0], document, texte[debut:fin]), touches))
    return sortie

"""count_video : la fonction livrée au Membre 2 (API)."""
import os
import tempfile
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Callable, Iterator, Sequence

import cv2
import imageio_ffmpeg
import supervision as sv
import yaml
from ultralytics import YOLO

from .compteur import CLASSES, CompteurLigne
from .vitesse import EstimateurVitesse

RACINE = Path(__file__).resolve().parent.parent
TRACKER = RACINE / "config" / "bytetrack.yaml"
# Couleurs BGR par classe : voiture bleu, moto vert, bus orange, camion violet.
COULEURS = {2: (235, 120, 40), 3: (80, 170, 60), 5: (30, 140, 245), 7: (190, 70, 140)}


@dataclass
class ResultatComptage:
    total: int
    par_classe: dict[str, int]
    par_sens: dict[str, int]
    detail: dict[str, dict[str, int]]
    passages: list[dict]
    images_traitees: int
    duree_traitement_s: float
    images_par_seconde: float
    video_annotee: str | None
    modele: str

    def to_dict(self) -> dict:
        return asdict(self)


def lire_infos(video) -> tuple[int, int, float, int]:
    cap = cv2.VideoCapture(str(video))
    try:
        if not cap.isOpened():
            raise ValueError(f"Vidéo illisible : {video}")
        largeur = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        hauteur = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        return largeur, hauteur, fps, int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    finally:
        cap.release()


def suivre(video, modele, seuil=0.25, classes=None, imgsz=640, saut=1,
           tracker=TRACKER) -> Iterator[tuple[int, object, sv.Detections]]:
    """Donne (numéro d'image, image, véhicules suivis) pour chaque image traitée."""
    if not 0 < seuil < 1:
        raise ValueError("Le seuil doit être entre 0 et 1.")
    if saut < 1:
        raise ValueError("saut doit être au moins 1.")
    classes = list(CLASSES) if classes is None else list(classes)
    if not classes or not set(classes) <= set(CLASSES):
        raise ValueError(f"Classes possibles : {list(CLASSES)}")

    # ByteTrack utilise aussi les détections faibles pour ne pas perdre un véhicule :
    # YOLO garde donc tout ce qui dépasse le seuil bas, ByteTrack applique « seuil ».
    reglages = yaml.safe_load(Path(tracker).read_text(encoding="utf-8"))
    reglages["track_high_thresh"] = reglages["new_track_thresh"] = seuil
    reglages["track_low_thresh"] = bas = min(reglages["track_low_thresh"], seuil)
    fichier, chemin = tempfile.mkstemp(suffix=".yaml")
    with os.fdopen(fichier, "w", encoding="utf-8") as f:
        yaml.safe_dump(reglages, f)

    # Un modèle par vidéo : deux jobs en parallèle ne mélangent pas leurs identifiants.
    yolo = YOLO(str(modele), task="detect")
    cap = cv2.VideoCapture(str(video))
    try:
        numero = -1
        while cap.grab():
            numero += 1
            if numero % saut:
                continue
            ok, image = cap.retrieve()
            if not ok:
                break
            r = yolo.track(image, persist=True, tracker=chemin, conf=bas,
                           classes=classes, imgsz=imgsz, device="cpu", verbose=False)[0]
            det = sv.Detections.from_ultralytics(r)
            if det.tracker_id is None:
                det = sv.Detections.empty()
            yield numero, image, det
    finally:
        cap.release()
        os.unlink(chemin)


def _dessiner(image, det, ligne_px, compteur):
    ep = max(2, image.shape[0] // 300)
    if det.tracker_id is not None:
        for (x1, y1, x2, y2), c, ident in zip(det.xyxy.astype(int), det.class_id, det.tracker_id):
            x1, y1, x2, y2 = int(x1), int(y1), int(x2), int(y2)
            cv2.rectangle(image, (x1, y1), (x2, y2), COULEURS[int(c)], ep)
            cv2.putText(image, f"{CLASSES[int(c)]} {int(ident)}", (x1, max(18, y1 - 6)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.25 * ep, COULEURS[int(c)], ep)
    a, b = ligne_px[:2], ligne_px[2:]
    cv2.line(image, a, b, (0, 0, 255), ep + 1)
    par_sens = [sum(v[s] for v in compteur.comptes().values()) for s in ("sens_1", "sens_2")]
    texte = f"Sens 1 : {par_sens[0]}   Sens 2 : {par_sens[1]}"
    cv2.putText(image, texte, (12, 12 + 14 * ep), cv2.FONT_HERSHEY_SIMPLEX, 0.35 * ep, (0, 0, 0), ep * 3)
    cv2.putText(image, texte, (12, 12 + 14 * ep), cv2.FONT_HERSHEY_SIMPLEX, 0.35 * ep, (255, 255, 255), ep)


def count_video(
    video: str | Path,
    ligne: Sequence[float],
    modele: str | Path = "yolo26n.pt",
    seuil: float = 0.25,
    classes: Sequence[int] | None = None,
    sortie: str | Path | None = None,
    imgsz: int = 640,
    saut: int = 1,
    progression: Callable[[float], None] | None = None,
    tracker: str | Path = TRACKER,
    zone_vitesse: dict | None = None,
) -> ResultatComptage:
    """Compte les véhicules qui franchissent une ligne.

    video        chemin de la vidéo
    ligne        (x1, y1, x2, y2) entre 0 et 1, indépendant de la résolution
    modele       fichier .pt ou dossier OpenVINO
    seuil        seuil de confiance, entre 0 et 1
    classes      identifiants COCO à compter (2 voiture, 3 moto, 5 bus, 7 camion) ; None = les 4
    sortie       chemin du MP4 annoté (H.264), ou None pour ne pas l'écrire
    saut         1 = toutes les images, 2 = une sur deux...
    progression  appelée avec un nombre entre 0 et 1 (pour l'état du job)
    zone_vitesse option BE14 : {"points": 4 coins entre 0 et 1, "largeur_m": ..., "longueur_m": ...}
                 ajoute « vitesse_kmh » à chaque passage (None si non mesurable)

    Lève ValueError si la vidéo est illisible ou un réglage invalide (HTTP 422).
    """
    if len(ligne) != 4 or not all(0 <= v <= 1 for v in ligne):
        raise ValueError("La ligne doit contenir 4 nombres entre 0 et 1.")
    if tuple(ligne[:2]) == tuple(ligne[2:]):
        raise ValueError("Les deux extrémités de la ligne sont identiques.")
    largeur, hauteur, fps, nb_images = lire_infos(video)
    ligne_px = tuple(round(v * t) for v, t in zip(ligne, (largeur, hauteur) * 2))
    compteur = CompteurLigne(ligne_px)
    vitesse = None
    if zone_vitesse:
        points = [(x * largeur, y * hauteur) for x, y in zone_vitesse["points"]]
        vitesse = EstimateurVitesse(points, zone_vitesse["largeur_m"], zone_vitesse["longueur_m"])
    ecrivain = None
    traitees = 0
    debut = time.perf_counter()
    try:
        for numero, image, det in suivre(video, modele, seuil, classes, imgsz, saut, tracker):
            compteur.ajouter(det, numero / fps)
            if vitesse:
                vitesse.ajouter(det, numero / fps)
            traitees += 1
            if sortie is not None:
                if ecrivain is None:
                    Path(sortie).parent.mkdir(parents=True, exist_ok=True)
                    ecrivain = imageio_ffmpeg.write_frames(
                        str(sortie), (largeur, hauteur), pix_fmt_in="bgr24", fps=fps / saut,
                        codec="libx264", macro_block_size=2,
                        output_params=["-movflags", "+faststart"])
                    ecrivain.send(None)
                _dessiner(image, det, ligne_px, compteur)
                ecrivain.send(image.tobytes())
            if progression and nb_images > 0:
                progression(min(1.0, (numero + 1) / nb_images))
    finally:
        if ecrivain is not None:
            ecrivain.close()
    if traitees == 0:
        raise ValueError(f"Aucune image lisible dans : {video}")
    duree = time.perf_counter() - debut
    detail = compteur.comptes()
    passages = compteur.passages()
    if vitesse:
        for p in passages:
            p["vitesse_kmh"] = vitesse.kmh(p["id"])
    return ResultatComptage(
        total=len(passages),
        par_classe={c: sum(v.values()) for c, v in detail.items()},
        par_sens={s: sum(v[s] for v in detail.values()) for s in ("sens_1", "sens_2")},
        detail=detail,
        passages=passages,
        images_traitees=traitees,
        duree_traitement_s=round(duree, 2),
        images_par_seconde=round(traitees / duree, 2),
        video_annotee=str(sortie) if sortie is not None else None,
        modele=str(modele),
    )

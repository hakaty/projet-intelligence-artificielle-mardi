"""Comptage par ligne virtuelle, par classe et par sens (aucun modèle ici)."""
from collections import Counter, defaultdict
from dataclasses import dataclass

import supervision as sv

# Identifiants COCO des 4 classes du cahier des charges.
CLASSES = {2: "voiture", 3: "moto", 5: "bus", 7: "camion"}
SENS = ("sens_1", "sens_2")


@dataclass
class Passage:
    temps_s: float
    id_vehicule: int
    sens: str


class CompteurLigne:
    """Compte chaque véhicule une seule fois, quand son centre franchit la ligne.

    Ligne tracée de gauche à droite : sens_1 = vers le bas de l'écran, sens_2 = vers le haut.
    Ligne tracée de haut en bas : sens_1 = vers la gauche, sens_2 = vers la droite.
    Inverser les deux extrémités inverse les deux sens.
    """

    def __init__(self, ligne_px):
        x1, y1, x2, y2 = ligne_px
        self.zone = sv.LineZone(
            start=sv.Point(x1, y1),
            end=sv.Point(x2, y2),
            triggering_anchors=[sv.Position.CENTER],
        )
        self._votes = defaultdict(Counter)
        self._passages: dict[int, Passage] = {}

    def ajouter(self, detections: sv.Detections, temps_s: float) -> None:
        if detections.tracker_id is not None:
            for ident, classe in zip(detections.tracker_id, detections.class_id):
                self._votes[int(ident)][int(classe)] += 1
        entre, sort = self.zone.trigger(detections)
        for i in range(len(detections)):
            if not (entre[i] or sort[i]):
                continue
            ident = int(detections.tracker_id[i])
            # Un véhicule qui fait demi-tour n'est pas recompté.
            if ident not in self._passages:
                sens = SENS[1] if entre[i] else SENS[0]
                self._passages[ident] = Passage(round(temps_s, 2), ident, sens)

    def classe_de(self, ident: int) -> str:
        """Classe la plus fréquente du véhicule : YOLO hésite parfois (voiture/camion)."""
        return CLASSES[self._votes[ident].most_common(1)[0][0]]

    def passages(self) -> list[dict]:
        return [
            {"temps_s": p.temps_s, "id": p.id_vehicule,
             "classe": self.classe_de(p.id_vehicule), "sens": p.sens}
            for p in self._passages.values()
        ]

    def comptes(self) -> dict[str, dict[str, int]]:
        total = {c: {s: 0 for s in SENS} for c in CLASSES.values()}
        for p in self.passages():
            total[p["classe"]][p["sens"]] += 1
        return total

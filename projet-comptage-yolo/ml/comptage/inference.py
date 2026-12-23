"""Contrat entre le modèle (Membre 1 · Hajar) et l'API (Membre 2 · Malak).

L'API appelle ce module par app/integrations.py. Tant que les deux fonctions
ci-dessous ne sont pas écrites, l'API répond 503 « non livré » : c'est normal.

À écrire (cahier des charges : BE2, BE3, BE4, BE10, BE12) :

    def count_image(path: str, confidence: float) -> dict:
        '''Détection YOLO sur une image.
        Renvoie {"boxes": [{"label", "confidence", "x1", "y1", "x2", "y2", "track_id"}],
                 "counts": {"car": 4, "motorcycle": 1, "bus": 1, "truck": 1}}'''

    def count_video(path: str, line: list[int], confidence: float) -> dict:
        '''YOLO + ByteTrack + franchissement de la ligne [x1, y1, x2, y2].
        Renvoie {"total": 176,
                 "by_class": {"car": 128, "motorcycle": 31, "bus": 6, "truck": 11},
                 "by_direction": {"in": 97, "out": 79}}'''

Les formats exacts sont DetectionOut et CountOut dans
backend/app/api/schemas.py : ne pas les changer sans prévenir Malak.
"""

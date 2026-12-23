"""Caméras 511NY (Membre 4 · El Mehdi). Cahier des charges : section 2.4, UC17.

La clé ne vient QUE de la variable d'environnement NY511_API_KEY : jamais dans Git.

À écrire :

    def list_cameras() -> list[dict]:
        '''[{"id": "R11_002", "name": "I-495 @ 48th St", "location": "Queens"}]
        Liste mise en cache 1 h (10 appels par minute au plus).'''

    def capture_camera(camera_id: str, duration_seconds: int) -> dict:
        '''Capture 30 à 60 s du flux, puis comptage avec comptage.inference.'''

Format exact : CameraOut et DetectionOut dans backend/app/api/schemas.py.
"""

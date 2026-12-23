"""Fabrique data/videos/demo.mp4 : un bus qui traverse l'image. Sert à vérifier l'installation."""
import cv2
import imageio_ffmpeg
import numpy as np
from ultralytics.utils import ASSETS


def fabriquer(chemin="data/videos/demo.mp4", n=60):
    bus = cv2.resize(cv2.imread(str(ASSETS / "bus.jpg"))[220:760, :], (405, 270))
    w = imageio_ffmpeg.write_frames(str(chemin), (1280, 720), pix_fmt_in="bgr24", fps=25)
    w.send(None)
    for i in range(n):
        image = np.full((720, 1280, 3), 110, np.uint8)
        x = 20 + i * (1280 - 445) // (n - 1)
        image[230:500, x:x + 405] = bus
        w.send(image.tobytes())
    w.close()
    return chemin


if __name__ == "__main__":
    print("Vidéo créée :", fabriquer())

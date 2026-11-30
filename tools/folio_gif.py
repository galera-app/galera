#!/usr/bin/env python3
"""GIF animados de Folio (img/folio-saluda.gif, folio-no-sabe.gif, folio-contento.gif): 128 × 144 px, fondo blanco, en bucle.
Para donde no entra un SVG animado (WhatsApp, mensajes). La grilla sale de asistente/folio.js: se lee de ahí para no duplicarla.
Hace falta Pillow. Uso: python tools/folio_gif.py"""
import re
from pathlib import Path
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
JS = (RAIZ / "asistente" / "folio.js").read_text(encoding="utf-8")
GRILLA = re.findall(r"'([KWB.]{16})'", JS)
COLOR = {"K": (0x14, 0x17, 0x1A), "W": (255, 255, 255), "B": (0x06, 0x71, 0xE0)}
PUPILAS = [(5, 6), (10, 6)]; PATA = [(14, 8), (15, 8)]
ESC = 8
assert len(GRILLA) == 16, GRILLA

def cuadro(dx=0, dy=0, pata_dy=0):
    im = Image.new("RGB", (16 * ESC, 18 * ESC), (255, 255, 255))
    px = im.load()
    def pintar(x, y, c):
        for i in range(ESC):
            for j in range(ESC):
                X, Y = x * ESC + i, (y + 2) * ESC + j   # dos píxeles de aire arriba, como el viewBox del SVG
                if 0 <= X < im.width and 0 <= Y < im.height: px[X, Y] = c
    for y, fila in enumerate(GRILLA):
        for x, ch in enumerate(fila):
            if ch == "." or (x, y) in PATA: continue
            pintar(x + dx, y + dy, COLOR[ch])
    for x, y in PATA:
        pintar(x + dx, y + dy + pata_dy, COLOR[GRILLA[y][x]])
    return im

ANIMACIONES = {
    "saluda": [dict(pata_dy=d) for d in (0, -3, -3, -2, -2, -3, -3, -2, -2, -3, -3, -2, 0, 0)],
    "no-sabe": [dict(dx=d) for d in (0, -1, -1, 1, 1, -1, -1, 1, 1, 0, 0, 0)],
    "contento": [dict(dy=d) for d in (0, -2, -3, -2, 0, -2, -3, -2, 0, 0, 0, 0)],
}
for nombre, pasos in ANIMACIONES.items():
    cuadros = [cuadro(**p) for p in pasos]
    cuadros[0].save(RAIZ / "img" / f"folio-{nombre}.gif", save_all=True, append_images=cuadros[1:], duration=110, loop=0, optimize=True)
    print(f"img/folio-{nombre}.gif")

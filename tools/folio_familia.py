#!/usr/bin/env python3
"""Pasa a los colores de Galera las criaturas de Ficha (Ficha.github.io, assets/press/criaturas/*.svg) y las deja en img/familia/.
Mismo dibujo, píxel por píxel: el verde lima #c6ff00 pasa al azul #0671E0, el blanco a #FFFFFF y el negro a #14171A.
Folio no va acá (es la mascota, ver asistente/folio.js) ni Ficha, el robot de la firma personal.
Uso: python tools/folio_familia.py <carpeta con los SVG de Ficha>"""
import re, sys
from pathlib import Path

COLORES = {"#c6ff00": "#0671E0", "#f5f5f3": "#FFFFFF", "#0b0b0c": "#14171A"}
# archivo -> (nombre, qué es)
FAMILIA = {
    "agnes-fantasma": ("Agnes", "el fantasma"), "alicia-pocion": ("Alicia", "la poción"), "arch-tumba": ("Arch", "la tumba"),
    "ceibo-brote": ("Ceibo", "el brote"), "cronos-reloj": ("Cronos", "el reloj"), "curry-rollo": ("Curry", "el rollo"),
    "egg-huevo": ("Egg", "el huevo"), "erlen-matraz": ("Erlen", "el matraz"), "figaro-reportero": ("Figaro", "el reportero"),
    "hermes-sobre": ("Hermes", "el sobre"), "lux-llama": ("Lux", "la llama"), "melan-tintero": ("Mélan", "el tintero"),
    "nazareno-imprenta": ("Nazareno", "la imprenta"), "noctua-buho": ("Noctua", "el búho"), "rufo-zorzal": ("Rufo", "el zorzal"),
    "tecla-teclado": ("Tecla", "el teclado"), "tomatina-tomate": ("Tomatina", "el tomate"),
}

def main(origen):
    raiz = Path(__file__).resolve().parent.parent
    sal = raiz / "img" / "familia"; sal.mkdir(parents=True, exist_ok=True)
    lista = []
    for slug, (nombre, que) in FAMILIA.items():
        s = (Path(origen) / f"{slug}.svg").read_text(encoding="utf-8")
        for a, b in COLORES.items(): s = s.replace(a, b)
        assert not re.search(r"#c6ff00|#f5f5f3|#0b0b0c", s, re.I), slug
        (sal / f"{slug}.svg").write_text(s, encoding="utf-8")
        lista.append({"slug": slug, "nombre": nombre, "que": que})
    print(f"{len(lista)} criaturas en img/familia/")

if __name__ == "__main__":
    if len(sys.argv) != 2: sys.exit(__doc__)
    main(sys.argv[1])

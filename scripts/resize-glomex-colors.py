"""Genera variantes de 320 px de las fotos de colores Glomex (TAREA-026).

Lee public/colores/glomex/<gama>/<slug>.webp (480x480) y escribe
public/colores/glomex/<gama>/<slug>-320.webp con calidad WebP 85.
Uso: python scripts/resize-glomex-colors.py
"""
from pathlib import Path

from PIL import Image

ANCHO = 320
CALIDAD = 85
RAIZ = Path(__file__).resolve().parent.parent / "public" / "colores" / "glomex"


def main():
    generadas = 0
    for origen in sorted(RAIZ.glob("*/*.webp")):
        if origen.stem.endswith(f"-{ANCHO}"):
            continue
        destino = origen.with_name(f"{origen.stem}-{ANCHO}.webp")
        with Image.open(origen) as im:
            alto = round(im.height * ANCHO / im.width)
            im.resize((ANCHO, alto), Image.LANCZOS).save(destino, "WEBP", quality=CALIDAD, method=6)
        generadas += 1
    print(f"{generadas} variantes de {ANCHO} px generadas en {RAIZ}")


if __name__ == "__main__":
    main()

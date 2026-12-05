"""Convierte las imagenes de temporada a WebP para el sitio publico (TAREA-031).

Uso:
    python scripts/convert-temporada.py ["C:/Users/Full Party/Desktop/Temporada Navidad"]

Lee los PNG de la carpeta de origen (solo lectura: no modifica ni borra nada ahi)
y escribe en public/temporada/navidad/:
    <slug>.webp      lado largo maximo 900 px, calidad 82
    <slug>-480.webp  lado largo maximo 480 px, calidad 82

Los slugs son ASCII. SLUGS asigna un nombre corto a cada archivo conocido;
un archivo nuevo usa el slug automatico de su nombre y se avisa en consola.
"""
import os
import re
import sys
import unicodedata

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_SRC = r"C:\Users\Full Party\Desktop\Temporada Navidad"
OUT_DIR = os.path.join(ROOT, "public", "temporada", "navidad")
SIZES = ((900, ""), (480, "-480"))
QUALITY = 82

# slug automatico del archivo -> slug corto usado en src/data/temporadaNavidad.js
SLUGS = {
    "baston-de-caramelo-con-medidas": "baston-caramelo-34",
    "baston-de-caramelo-metalico-con-medidas-magenta": "baston-verde-dorado-60",
    "cabeza-de-santa-inflable-con-medidas": "cabeza-santa-35",
    "duendes-navidenos-metalicos-rojo-y-verde": "duendes-rojo-verde-29",
    "esfera-navidena-metalica-54-x-70-cm": "esfera-navidena-28",
    "globo-baston-turquesa-150-cm": "baston-turquesa-60",
    "globo-foil-baston-rosa-pastel-con-medidas": "baston-rosa-17",
    "globo-gorro-navideno-brillante-con-medidas": "gorro-navideno-25",
    "globo-soldado-cascanueces-navideno": "soldado-cascanueces-100cm",
    "globo-baston-de-caramelo-con-medidas": "baston-caramelo-17",
    "globo-caramelo-verde-y-dorado-con-medidas": "baston-verde-dorado-76cm",
    "globo-de-ciervo-dorado-de-32-pulgadas": "reno-dorado-32",
    "globo-de-reno-dorado-de-49-pulgadas": "reno-dorado-49",
    "globo-reno-dorado-de-70-pulgadas": "reno-dorado-70",
    "globo-reno-inflable-con-medidas": "reno-blanco-90cm",
    "globo-arbol-navideno-verde-120-cm": "arbol-navideno-48",
    "globo-arbol-navideno-metalico-con-medidas": "arbol-navideno-60",
    "globos-de-copo-de-nieve-rojo-y-azul": "copos-nieve-29",
    "globos-navidenos-de-fiesta-en-dorado": "esferas-con-mono",
    "globos-navidenos-mini-en-cuadricula-festiva": "mini-navidenos-16",
    "infografia-de-cascanueces-inflable": "cascanueces-60",
    "infografia-de-globos-caramelo-multicolor": "caramelos-colores-25",
    "infografia-de-santa-inflable-con-medidas-1": "santa-con-base-48",
    "infografia-de-santa-inflable-con-medidas": "santa-60",
    "infografia-de-baston-de-caramelo-metalico": "baston-rojo-dorado-60",
    "reno-navideno-inflable-con-medidas": "reno-rojo-60",
    "torre-navidena-de-globos-festivos": "torre-navidena-60",
    "trio-de-renos-dorados-inflables": "trio-renos-dorados",
}


def auto_slug(filename):
    base = os.path.splitext(filename)[0]
    base = unicodedata.normalize("NFKD", base).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "-", base.lower()).strip("-")


def convert(src_dir):
    os.makedirs(OUT_DIR, exist_ok=True)
    files = sorted(f for f in os.listdir(src_dir) if f.lower().endswith(".png"))
    total = 0
    for filename in files:
        auto = auto_slug(filename)
        slug = SLUGS.get(auto)
        if not slug:
            slug = auto
            print(f"AVISO: {filename!r} no tiene slug corto; se usa {slug!r}")
        with Image.open(os.path.join(src_dir, filename)) as im:
            im.load()
            mode = "RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB"
            base = im.convert(mode)
            for max_side, suffix in SIZES:
                copy = base.copy()
                copy.thumbnail((max_side, max_side), Image.LANCZOS)
                out = os.path.join(OUT_DIR, f"{slug}{suffix}.webp")
                copy.save(out, "WEBP", quality=QUALITY, method=6)
                total += os.path.getsize(out)
                print(f"{filename} -> {os.path.relpath(out, ROOT)} {copy.size} {os.path.getsize(out) // 1024} KiB")
    print(f"{len(files)} imagenes, {total // 1024} KiB en total")


if __name__ == "__main__":
    convert(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_SRC)

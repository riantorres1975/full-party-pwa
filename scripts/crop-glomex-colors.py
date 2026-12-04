"""Recorta cada color de las páginas del catálogo Glomex y genera colores.json.

Páginas: cuadrícula 2 columnas x 4 filas; globo a la izquierda de cada celda.
Uso: python crop_glomex.py <carpeta_origen> <carpeta_salida_imgs> <json_salida>
"""
import json, sys, unicodedata, re
from pathlib import Path
from PIL import Image, ImageFilter

SRC, OUT, JSON_OUT = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])

# gama -> (carpeta, prefijo de código, medidas, [(archivo, [nombres en orden de lectura])])
GAMAS = [
    ('estandar', 'Estándar', 'ES', ['5"', '10"', '12"', '18"', '36"'], 'Estandar', [
        ('(2).jpeg', ['Amarillo', 'Rojo', 'Naranja', 'Rosa bebé', 'Rosa pink', 'Fucsia', 'Blanco', 'Negro']),
        ('(3).jpeg', ['Azul', 'Azul bebé', 'Azul turquesa', 'Verde lima', 'Verde', 'Amarillo limón', 'Verde oscuro', 'Morado']),
        ('(4).jpeg', ['Bolsa surtida']),
    ]),
    ('pastel', 'Pastel', 'PA', ['5"', '10"', '12"', '18"', '36"'], 'Pastel', [
        ('11.09.20 AM.jpeg', ['Amarillo pastel', 'Rojo pastel', 'Naranja pastel', 'Rosa pastel', 'Fucsia pastel', 'Lila pastel', 'Verde pastel', 'Verde limón pastel']),
        ('11.09.20 AM (1).jpeg', ['Azul pastel', 'Turquesa pastel', 'Gris pastel', 'Bolsa surtida']),
    ]),
    ('retro', 'Retro', 'RE', ['5"', '10"', '12"', '18"', '36"'], 'Retro', [
        ('(3).jpeg', ['Arena', 'Gris audaz', 'Verde oliva', 'Verde manzana', 'Piel', 'Rosa hot', 'Rosa retro', 'Azul royal']),
        ('(4).jpeg', ['Durazno', 'Café', 'Caqui', 'Malva', 'Retro fucsia', 'Noche azul', 'Gris neblina', 'Rojo coral']),
        ('(5).jpeg', ['Vino tinto', 'Rojo oscuro', 'Naranja hermes', 'Azul hielo', 'Marfil', 'Azul índigo', 'Azul mate', 'Beige oscuro']),
        ('(6).jpeg', ['Crema', 'Cúrcuma', 'Marrón latte', 'Morado orquídea', 'Rosa palo', 'Verde humo', 'Verde selva']),
    ]),
    ('chrome', 'Chrome', 'CH', ['5"', '10"', '12"', '18"', '36"'], 'Chrome', [
        ('page-0002.jpg', ['Arena', 'Azul agua', 'Azul océano', 'Azul pavorreal', 'Azul', 'Campo de oro', 'Champagne', 'Dorado rosa']),
        ('page-0003.jpg', ['Verde pavorreal', 'Verde pino', 'Azul bebé', 'Rojo malva', 'Verde lima', 'Verde', 'Rosa oro', 'Rosa']),
        ('page-0004.jpg', ['Plata', 'Rojo', 'Rosa bebé', 'Rosa coral', 'Rosa rosa', 'Rosa vintage', 'Topo', 'Verde manzana']),
        ('page-0005.jpg', ['Dorado', 'Durazno', 'Fucsia', 'Marrón rosado', 'Marrón té', 'Morado', 'Naranja', 'Negro']),
        ('page-0006.jpg', ['Dorado mate']),
    ]),
    ('trendy', 'Trendy', 'TR', ['12"'], 'Trendy', [
        ('page-0008.jpg', ['Café madera', 'Café trendy', 'Coco vintage', 'Fucsia cristal', 'Heliotropo', 'Latte', 'Mostaza', 'Pitaya']),
        ('page-0009.jpg', ['Aguacate', 'Albaricoque', 'Amarillo gema', 'Amarillo hierba', 'Agua azul', 'Agua océano', 'Azul pavorreal', 'Borgoña']),
        ('page-0010.jpg', ['Uva cristal', 'Verde azulado cristal', 'Verde bosque', 'Verde negro', 'Zafiro cristal', 'Naranja palo']),
        ('page-0011.jpg', ['Púrpura claro', 'Púrpura oscuro', 'Rosa claro', 'Rosa pálido', 'Rosa rosa', 'Rosa sakura', 'Rosa viejo', 'Turquesa trendy']),
    ]),
    ('hazy', 'Hazy', 'HZ', ['12"'], 'Hazy', [
        ('page-0013.jpg', ['Gris humo', 'Gris rosado', 'Marrón brumoso', 'Marrón cameo', 'Marrón naranja', 'Morado taro', 'Rosa lila', 'Verde gris']),
        ('page-0014.jpg', ['Azul acero', 'Azul brumoso', 'Azul denim', 'Azul lago', 'Blanco milk', 'Chocolate', 'Gris denim', 'Gris grafito']),
        ('page-0015.jpg', ['Verde luna', 'Verde polvo', 'Verde primavera', 'Verde tierno', 'Verde tinta']),
    ]),
]

# Geometría relativa a la página (medida sobre las hojas de contacto).
ROW_TOP, ROW_H = 0.038, 0.228       # primera fila y alto de fila
COL_X = (0.0, 0.5)                  # inicio de cada columna
ZONE_W = 0.46                       # ancho de la zona del globo dentro de la celda
SIZE = 480                          # px del recorte final

# Restos pegados al globo que la detección no separa: rectángulos a blanquear (px del recorte final).
PATCHES = {
    ('chrome', 'verde-pavorreal'): [(395, 215, 445, 280)],   # letra "P"
    ('hazy', 'blanco-milk'): [(385, 205, 432, 262)],         # letra "B"
    ('hazy', 'chocolate'): [(382, 215, 420, 272)],           # letra "C"
    ('hazy', 'marron-naranja'): [(0, 0, 480, 78)],           # globos de la fila de arriba
    ('hazy', 'verde-tierno'): [(0, 0, 480, 92)],             # globos de la fila de arriba
}


def slugify(text):
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')


def is_fg(px):
    r, g, b = px
    mx, mn = max(px), min(px)
    sat = (mx - mn) / mx if mx else 0
    # fondo: blanco o marca de agua lavanda muy clara
    return mn < 215 or (sat > 0.22 and mx < 250)


def neighbors(i, w, n):
    x = i % w
    if x > 0: yield i - 1
    if x < w - 1: yield i + 1
    if i >= w: yield i - w
    if i + w < n: yield i + w


def flood(starts, ok, w, n):
    seen, stack = set(starts), list(starts)
    while stack:
        i = stack.pop()
        for j in neighbors(i, w, n):
            if j not in seen and ok(j):
                seen.add(j); stack.append(j)
    return seen


def balloon_mask(zone):
    """Máscara del bloque conectado más grande (la pirámide), con huecos rellenos.
    Se erosiona primero para cortar letras, hilos y sombras que lo unen a otras cosas."""
    w, h = zone.size; n = w * h
    fg_img = Image.new('L', (w, h)); fg_img.putdata([255 if is_fg(p) else 0 for p in zone.getdata()])
    core = list(fg_img.filter(ImageFilter.MinFilter(5)).getdata())
    best, seen = set(), set()
    for i in range(n):
        if core[i] and i not in seen:
            comp = flood([i], lambda j: core[j], w, n)
            seen |= comp
            if len(comp) > len(best):
                best = comp
    grown = Image.new('L', (w, h)); grown.putdata([255 if i in best else 0 for i in range(n)])
    grown = list(grown.filter(ImageFilter.MaxFilter(5)).getdata())
    fg = list(fg_img.getdata())
    body = {i for i in range(n) if grown[i] and fg[i]}
    border = [i for i in range(n) if (i < w or i >= n - w or i % w in (0, w - 1)) and i not in body]
    outside = flood(border, lambda j: j not in body, w, n)
    return w, h, [i not in outside for i in range(n)]


def crop(page, idx):
    W, H = page.size
    row, col = divmod(idx, 2)
    top = int((ROW_TOP + row * ROW_H) * H)
    left = int(COL_X[col] * W)
    zone = page.crop((left, top, left + int(ZONE_W * W), top + int(ROW_H * H)))
    small = zone.resize((zone.width // 3, zone.height // 3))
    w, h, keep = balloon_mask(small)
    mask = Image.new('L', (w, h)); mask.putdata([255 if k else 0 for k in keep])
    mask = mask.filter(ImageFilter.MaxFilter(3)).resize(zone.size)
    x0, y0, x1, y1 = mask.getbbox()
    balloon = Image.new('RGB', zone.size, 'white'); balloon.paste(zone, (0, 0), mask)
    balloon = balloon.crop((x0, y0, x1, y1))
    side = int(max(balloon.size) * 1.08)
    out = Image.new('RGB', (side, side), 'white')
    out.paste(balloon, ((side - balloon.width) // 2, (side - balloon.height) // 2))
    return out.resize((SIZE, SIZE), Image.LANCZOS)


data = []
for slug, name, prefix, sizes, folder, pages in GAMAS:
    colors, n = [], 0
    for suffix, names in pages:
        [path] = [p for p in (SRC / folder).iterdir() if p.name.endswith(suffix)]
        page = Image.open(path).convert('RGB')
        for i, color in enumerate(names):
            n += 1
            cslug = slugify(color)
            dest = OUT / slug / f'{cslug}.webp'
            dest.parent.mkdir(parents=True, exist_ok=True)
            img = crop(page, i)
            for box in PATCHES.get((slug, cslug), []):
                img.paste('white', box)
            img.save(dest, 'WEBP', quality=90, method=6)
            colors.append({'codigo': f'{prefix}-{n:02d}', 'nombre': color, 'slug': cslug})
    data.append({'slug': slug, 'nombre': name, 'medidas': sizes, 'colores': colors})

JSON_OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding='utf-8')
print(sum(len(g['colores']) for g in data), 'colores')

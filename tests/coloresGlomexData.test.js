import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { GAMAS_GLOMEX, imagenColor, srcSetColor } from '../src/data/coloresGlomex.js';

const publicDir = fileURLToPath(new URL('../public', import.meta.url));

test('Glomex color data has unique gamas, codes and per-gama slugs', () => {
  const gamas = GAMAS_GLOMEX.map(({ slug }) => slug);
  assert.deepEqual(gamas, ['estandar', 'pastel', 'retro', 'chrome', 'trendy', 'hazy']);

  const codigos = GAMAS_GLOMEX.flatMap(({ colores }) => colores.map(({ codigo }) => codigo));
  assert.equal(codigos.length, 144);
  const repetidos = codigos.filter((codigo, index) => codigos.indexOf(codigo) !== index);
  assert.deepEqual(repetidos, [], 'códigos repetidos');

  for (const gama of GAMAS_GLOMEX) {
    assert.ok(gama.nombre && gama.medidas.length > 0, `gama ${gama.slug} sin nombre o medidas`);
    const slugs = gama.colores.map(({ slug }) => slug);
    const slugsRepetidos = slugs.filter((slug, index) => slugs.indexOf(slug) !== index);
    assert.deepEqual(slugsRepetidos, [], `slugs repetidos en ${gama.slug}`);
    for (const color of gama.colores) {
      assert.match(color.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, `slug inválido ${gama.slug}/${color.slug}`);
      assert.ok(color.nombre.trim(), `color sin nombre en ${gama.slug}`);
    }
  }
});

test('every Glomex color has a .webp photo in public/', () => {
  const faltantes = GAMAS_GLOMEX.flatMap((gama) => gama.colores
    .map((color) => imagenColor(gama.slug, color))
    .filter((ruta) => !ruta.endsWith('.webp') || !existsSync(`${publicDir}${ruta}`)));
  assert.deepEqual(faltantes, []);
});

test('every Glomex color has a 320 px .webp variant in public/', () => {
  const faltantes = GAMAS_GLOMEX.flatMap((gama) => gama.colores
    .map((color) => imagenColor(gama.slug, color, 320))
    .filter((ruta) => !ruta.endsWith('-320.webp') || !existsSync(`${publicDir}${ruta}`)));
  assert.deepEqual(faltantes, []);
});

test('srcSetColor lists the 320 and 480 px photos', () => {
  const [gama] = GAMAS_GLOMEX;
  const [color] = gama.colores;
  assert.equal(
    srcSetColor(gama.slug, color),
    `/colores/glomex/${gama.slug}/${color.slug}-320.webp 320w, /colores/glomex/${gama.slug}/${color.slug}.webp 480w`,
  );
});

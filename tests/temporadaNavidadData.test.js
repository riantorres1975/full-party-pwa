import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { PRODUCTOS_NAVIDAD, imagenNavidad, srcSetNavidad } from '../src/data/temporadaNavidad.js';

const publicDir = fileURLToPath(new URL('../public', import.meta.url));

test('cada producto navideño tiene slug único, nombre, alt y sus dos webp', () => {
  assert.equal(PRODUCTOS_NAVIDAD.length, 28);
  const slugs = PRODUCTOS_NAVIDAD.map(({ slug }) => slug);
  assert.equal(new Set(slugs).size, slugs.length, 'slugs repetidos');

  for (const { slug, nombre, alt } of PRODUCTOS_NAVIDAD) {
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `slug no ASCII: ${slug}`);
    assert.ok(nombre && nombre.length <= 32, `nombre vacío o largo: ${slug}`);
    assert.ok(alt && alt.length > nombre.length, `alt poco descriptivo: ${slug}`);
    assert.ok(existsSync(`${publicDir}${imagenNavidad(slug)}`), `falta ${imagenNavidad(slug)}`);
    assert.ok(existsSync(`${publicDir}${imagenNavidad(slug, 480)}`), `falta ${imagenNavidad(slug, 480)}`);
  }
});

test('imagenNavidad y srcSetNavidad arman las rutas 480/900', () => {
  assert.equal(imagenNavidad('santa-60'), '/temporada/navidad/santa-60.webp');
  assert.equal(imagenNavidad('santa-60', 480), '/temporada/navidad/santa-60-480.webp');
  assert.equal(srcSetNavidad('santa-60'), '/temporada/navidad/santa-60-480.webp 480w, /temporada/navidad/santa-60.webp 900w');
});

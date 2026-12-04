import assert from 'node:assert/strict';
import test from 'node:test';
import {
  agruparPorGama,
  coincidenciasEnOtrasGamas,
  construirMensajeColores,
  filtrarColores,
  normalizarTexto,
  resolverGama,
} from '../src/utils/coloresMensaje.js';
import { GAMAS_GLOMEX, imagenColor } from '../src/data/coloresGlomex.js';

test('builds the WhatsApp message with one line per chosen color', () => {
  assert.equal(
    construirMensajeColores([
      { gama: 'Chrome', nombre: 'Azul agua', codigo: 'CH-02' },
      { gama: 'Estándar', nombre: 'Rojo', codigo: 'ES-02' },
    ]),
    'Hola, me interesan estos colores de globos Glomex:\n• Chrome · Azul agua (CH-02)\n• Estándar · Rojo (ES-02)',
  );
  assert.equal(construirMensajeColores([]), 'Hola, me interesan estos colores de globos Glomex:');
});

test('normalizes text ignoring accents, case and extra spaces', () => {
  assert.equal(normalizarTexto('  Rosa   BEBÉ '), 'rosa bebe');
  assert.equal(normalizarTexto(null), '');
});

test('filters colors by name or code ignoring accents', () => {
  const colores = [
    { codigo: 'ES-04', nombre: 'Rosa bebé' },
    { codigo: 'ES-09', nombre: 'Azul' },
  ];
  assert.deepEqual(filtrarColores(colores, 'BEBE').map((c) => c.codigo), ['ES-04']);
  assert.deepEqual(filtrarColores(colores, 'es-09').map((c) => c.codigo), ['ES-09']);
  assert.equal(filtrarColores(colores, '   '), colores);
  assert.deepEqual(filtrarColores(colores, 'verde'), []);
});

test('resolves the active gama from the URL with a safe fallback', () => {
  assert.equal(resolverGama(GAMAS_GLOMEX, 'chrome'), 'chrome');
  assert.equal(resolverGama(GAMAS_GLOMEX, 'no-existe'), 'estandar');
  assert.equal(resolverGama(GAMAS_GLOMEX, null), 'estandar');
});

test('every Glomex color has a unique code and a photo path', () => {
  const codigos = GAMAS_GLOMEX.flatMap((gama) => gama.colores.map((color) => color.codigo));
  assert.equal(new Set(codigos).size, codigos.length);
  assert.equal(imagenColor('chrome', { slug: 'azul-agua' }), '/colores/glomex/chrome/azul-agua.webp');
});

test('lists the other gamas that match a search, in catalog order', () => {
  assert.deepEqual(coincidenciasEnOtrasGamas(GAMAS_GLOMEX, 'DURAZNO', 'estandar'), [
    { slug: 'retro', nombre: 'Retro', total: 1 },
    { slug: 'chrome', nombre: 'Chrome', total: 1 },
  ]);
  assert.deepEqual(coincidenciasEnOtrasGamas(GAMAS_GLOMEX, 'durazno', 'chrome'), [
    { slug: 'retro', nombre: 'Retro', total: 1 },
  ]);
  assert.deepEqual(coincidenciasEnOtrasGamas(GAMAS_GLOMEX, 'zzzz', 'estandar'), []);
  assert.deepEqual(coincidenciasEnOtrasGamas(GAMAS_GLOMEX, '  ', 'estandar'), []);
});

test('groups chosen colors by gama in catalog order, keeping pick order inside each gama', () => {
  const grupos = agruparPorGama(GAMAS_GLOMEX, [
    'chrome/azul-agua',
    'estandar/rojo',
    'no-existe/rojo',
    'chrome/arena',
    'estandar/amarillo',
    'hazy/gris-humo',
    'estandar/no-existe',
  ]);
  assert.deepEqual(
    grupos.map(({ gama, colores }) => [gama.slug, colores.map((color) => color.codigo)]),
    [
      ['estandar', ['ES-02', 'ES-01']],
      ['chrome', ['CH-02', 'CH-01']],
      ['hazy', ['HZ-01']],
    ],
  );
  assert.deepEqual(agruparPorGama(GAMAS_GLOMEX, []), []);
  assert.deepEqual(agruparPorGama(GAMAS_GLOMEX, undefined), []);

  const mensaje = construirMensajeColores(grupos.flatMap(({ gama, colores }) => (
    colores.map(({ nombre, codigo }) => ({ gama: gama.nombre, nombre, codigo }))
  )));
  assert.equal(mensaje, [
    'Hola, me interesan estos colores de globos Glomex:',
    '• Estándar · Rojo (ES-02)',
    '• Estándar · Amarillo (ES-01)',
    '• Chrome · Azul agua (CH-02)',
    '• Chrome · Arena (CH-01)',
    '• Hazy · Gris humo (HZ-01)',
  ].join('\n'));
});

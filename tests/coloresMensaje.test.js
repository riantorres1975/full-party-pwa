import assert from 'node:assert/strict';
import test from 'node:test';
import {
  agruparPorGama,
  codigosDeClaves,
  coincidenciasEnOtrasGamas,
  construirLinkColores,
  construirMensajeColores,
  filtrarColores,
  normalizarTexto,
  parsearCodigosColores,
  resolverGama,
  textoCodigosDesconocidos,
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

test('parses proposal codes ignoring case, spaces and repeats, keeping the given order', () => {
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'CH-33,RE-21,ES-05'), {
    claves: ['chrome/dorado-mate', 'retro/marfil', 'estandar/rosa-pink'],
    desconocidos: [],
  });
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, ' es-05 , Ch-33,,es-05, CH - 33 ,re-21 '), {
    claves: ['estandar/rosa-pink', 'chrome/dorado-mate', 'retro/marfil'],
    desconocidos: [],
  });
});

test('parses proposal codes reporting unknown codes once and handling empty input', () => {
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'xx-99,ES-02, XX-99 ,zz'), {
    claves: ['estandar/rojo'],
    desconocidos: ['XX-99', 'ZZ'],
  });
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'XX-99'), { claves: [], desconocidos: ['XX-99'] });
  for (const vacio of ['', ' , ,', null, undefined]) {
    assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, vacio), { claves: [], desconocidos: [] });
  }
});

test('builds the proposal link from the list keys and round-trips through the parser', () => {
  const claves = ['estandar/rosa-pink', 'retro/marfil', 'chrome/dorado-mate', 'no-existe/rojo'];
  const codigos = codigosDeClaves(GAMAS_GLOMEX, claves);
  assert.deepEqual(codigos, ['ES-05', 'RE-21', 'CH-33']);
  const link = construirLinkColores('https://example.com', codigos);
  assert.equal(link, 'https://example.com/?colores=ES-05,RE-21,CH-33#colores');
  const url = new URL(link);
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, url.searchParams.get('colores')).claves, claves.slice(0, 3));
});

test('describes unknown proposal codes in Spanish', () => {
  assert.equal(textoCodigosDesconocidos([]), '');
  assert.equal(textoCodigosDesconocidos(['XX-99']), '1 código no se encontró: XX-99');
  assert.equal(textoCodigosDesconocidos(['XX-99', 'ZZ']), '2 códigos no se encontraron: XX-99, ZZ');
  assert.equal(
    textoCodigosDesconocidos(['A', 'B', 'C', 'D', 'E', 'F', 'G']),
    '7 códigos no se encontraron: A, B, C, D, E y 2 más',
  );
});

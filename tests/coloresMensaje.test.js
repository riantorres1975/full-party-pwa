import assert from 'node:assert/strict';
import test from 'node:test';
import {
  agruparPorGama,
  buscarColores,
  codigosDeClaves,
  construirLinkColores,
  construirMensajeColores,
  desplazamientoCentrado,
  entradasLinkColores,
  filtrarColores,
  gamaAnterior,
  medidaPorDefecto,
  normalizarTexto,
  ordenarLineas,
  parametrosColorEnviado,
  parsearCantidad,
  parsearCodigosColores,
  resolverDetalle,
  resolverGama,
  resolverLineas,
  siguienteGama,
  siguienteMedida,
  textoCodigosDesconocidos,
  textoResumenLineas,
} from '../src/utils/coloresMensaje.js';
import { GAMAS_GLOMEX, imagenColor } from '../src/data/coloresGlomex.js';
import { sanitizeAnalyticsParams } from '../src/utils/analytics.js';

// Una línea (medida y cantidad) de un color elegido (TAREA-028).
const L = (medida, cantidad = null) => ({ medida, cantidad });
// Línea por defecto: 12" con cantidad por definir.
const L12 = [L('12"')];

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

test('searches colors across every gama by name, gama and code', () => {
  const buscar = (texto) => buscarColores(GAMAS_GLOMEX, texto).map(({ gama, color }) => `${gama.slug}:${color.codigo}`);
  // Todos los rojos, en el orden del catálogo (gama y luego color).
  const rojos = buscar('ROJO');
  assert.deepEqual(rojos.slice(0, 2), ['estandar:ES-02', 'pastel:PA-02']);
  assert.ok(rojos.includes('retro:RE-16') && rojos.includes('chrome:CH-18'));
  assert.deepEqual(rojos, [...rojos].sort((a, b) => {
    const orden = GAMAS_GLOMEX.map(({ slug }) => slug);
    return orden.indexOf(a.split(':')[0]) - orden.indexOf(b.split(':')[0]);
  }));
  // Nombre + gama: todas las palabras deben coincidir.
  assert.deepEqual(buscar('rojo pastel'), ['pastel:PA-02']);
  assert.deepEqual(buscar('dorado chrome'), buscar('chrome dorado'));
  assert.ok(buscar('dorado chrome').length >= 3);
  assert.ok(buscar('dorado chrome').every((item) => item.startsWith('chrome:')));
  // Sin acentos ni mayúsculas.
  assert.deepEqual(buscar('rosa BEBE'), buscar('rosa bebé'));
  assert.ok(buscar('bebé').includes('chrome:CH-11'));
  // Por código con o sin guion.
  assert.deepEqual(buscar('ch-33'), ['chrome:CH-33']);
  assert.deepEqual(buscar('CH33'), ['chrome:CH-33']);
  assert.deepEqual(buscar(' es-13 '), ['estandar:ES-13']);
  // Sin coincidencias o sin texto.
  assert.deepEqual(buscar('zzzz'), []);
  assert.deepEqual(buscar('rojo zzzz'), []);
  assert.deepEqual(buscar('   '), []);
  assert.deepEqual(buscar(null), []);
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
    lineas: { 'chrome/dorado-mate': L12, 'retro/marfil': L12, 'estandar/rosa-pink': L12 },
  });
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, ' es-05 , Ch-33,,es-05, CH - 33 ,re-21 '), {
    claves: ['estandar/rosa-pink', 'chrome/dorado-mate', 'retro/marfil'],
    desconocidos: [],
    lineas: { 'estandar/rosa-pink': L12, 'chrome/dorado-mate': L12, 'retro/marfil': L12 },
  });
});

test('parses proposal codes reporting unknown codes once and handling empty input', () => {
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'xx-99,ES-02, XX-99 ,zz'), {
    claves: ['estandar/rojo'],
    desconocidos: ['XX-99', 'ZZ'],
    lineas: { 'estandar/rojo': L12 },
  });
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'XX-99'), { claves: [], desconocidos: ['XX-99'], lineas: {} });
  for (const vacio of ['', ' , ,', null, undefined]) {
    assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, vacio), { claves: [], desconocidos: [], lineas: {} });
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

test('builds message lines with size, quantity and sold-out mark', () => {
  assert.equal(
    construirMensajeColores([
      { gama: 'Chrome', nombre: 'Dorado mate', codigo: 'CH-33', medida: '12"', cantidad: 50 },
      { gama: 'Retro', nombre: 'Marfil', codigo: 'RE-21', medida: '18"', cantidad: null },
      { gama: 'Estándar', nombre: 'Rosa pink', codigo: 'ES-05', medida: '12"', cantidad: 1, agotado: true },
      { gama: 'Hazy', nombre: 'Gris humo', codigo: 'HZ-01', medida: '12"', agotado: true },
    ]),
    [
      'Hola, me interesan estos colores de globos Glomex:',
      '• Chrome · Dorado mate (CH-33) — 12" × 50 pzas',
      '• Retro · Marfil (RE-21) — 18" × cantidad por definir',
      '• Estándar · Rosa pink (ES-05) — 12" × 1 pza (agotado)',
      '• Hazy · Gris humo (HZ-01) — 12" × cantidad por definir (agotado)',
    ].join('\n'),
  );
});

test('resolves default size and valid quantities per gama', () => {
  const estandar = GAMAS_GLOMEX.find(({ slug }) => slug === 'estandar');
  const hazy = GAMAS_GLOMEX.find(({ slug }) => slug === 'hazy');
  assert.equal(medidaPorDefecto(estandar), '12"');
  assert.equal(medidaPorDefecto(hazy), '12"');
  assert.equal(medidaPorDefecto({ medidas: ['5"', '10"'] }), '5"');
  assert.deepEqual(resolverDetalle(estandar, undefined), { medida: '12"', cantidad: null });
  assert.deepEqual(resolverDetalle(estandar, { medida: '18"', cantidad: 50 }), { medida: '18"', cantidad: 50 });
  assert.deepEqual(resolverDetalle(hazy, { medida: '18"', cantidad: 0 }), { medida: '12"', cantidad: null });
  assert.equal(parsearCantidad('50'), 50);
  assert.equal(parsearCantidad(' 7 '), 7);
  for (const invalida of ['0', '-3', '2.5', 'abc', '', null, '100000']) {
    assert.equal(parsearCantidad(invalida), null, String(invalida));
  }
});

test('parses proposal codes with optional size and quantity', () => {
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'CH-33:12:50,RE-21:18,ES-05'), {
    claves: ['chrome/dorado-mate', 'retro/marfil', 'estandar/rosa-pink'],
    desconocidos: [],
    lineas: {
      'chrome/dorado-mate': [L('12"', 50)],
      'retro/marfil': [L('18"')],
      'estandar/rosa-pink': L12,
    },
  });
  // Medida inválida para la gama → por defecto; cantidad inválida → se ignora.
  // Hazy solo tiene 12"; con comillas, minúsculas y espacios también se lee.
  // Desde TAREA-028 el mismo código con otra medida es otra línea (es-05:36:9).
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'hz-01:18:20, es-02 : 18" : 0 ,ch-33:7:abc,ES-05::30,es-05:36:9'), {
    claves: ['hazy/gris-humo', 'estandar/rojo', 'chrome/dorado-mate', 'estandar/rosa-pink'],
    desconocidos: [],
    lineas: {
      'hazy/gris-humo': [L('12"', 20)],
      'estandar/rojo': [L('18"')],
      'chrome/dorado-mate': L12,
      'estandar/rosa-pink': [L('12"', 30), L('36"', 9)],
    },
  });
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'XX-99:12:50').desconocidos, ['XX-99']);
});

test('builds the proposal link with size and quantity and round-trips through the parser', () => {
  const claves = ['chrome/dorado-mate', 'retro/marfil', 'estandar/rosa-pink', 'hazy/gris-humo', 'no-existe/rojo'];
  const lineas = {
    'chrome/dorado-mate': [L('12"', 50)],
    'retro/marfil': [L('18"')],
    'hazy/gris-humo': [{ medida: '18"', cantidad: 0 }],
  };
  const entradas = entradasLinkColores(GAMAS_GLOMEX, claves, lineas);
  assert.deepEqual(entradas, [
    { codigo: 'CH-33', medida: '12"', cantidad: 50 },
    { codigo: 'RE-21', medida: '18"' },
    { codigo: 'ES-05' },
    { codigo: 'HZ-01' },
  ]);
  const link = construirLinkColores('https://example.com', entradas);
  assert.equal(link, 'https://example.com/?colores=CH-33:12:50,RE-21:18,ES-05,HZ-01#colores');
  const leido = parsearCodigosColores(GAMAS_GLOMEX, new URL(link).searchParams.get('colores'));
  assert.deepEqual(leido.claves, claves.slice(0, 4));
  assert.deepEqual(leido.lineas, {
    'chrome/dorado-mate': [L('12"', 50)],
    'retro/marfil': [L('18"')],
    'estandar/rosa-pink': L12,
    'hazy/gris-humo': L12,
  });
});

test('builds GA params for each sent color without dropping them in sanitization', () => {
  const params = parametrosColorEnviado({ codigo: 'CH-33', gama: 'chrome', medida: '12"', cantidad: 50 });
  assert.deepEqual(params, { codigo: 'CH-33', gama: 'chrome', medida: '12"', cantidad: 50 });
  assert.deepEqual(sanitizeAnalyticsParams(params), params);
  const sinCantidad = parametrosColorEnviado({ codigo: 'RE-21', gama: 'retro', medida: '18"', cantidad: null });
  assert.deepEqual(sinCantidad, { codigo: 'RE-21', gama: 'retro', medida: '18"' });
  assert.deepEqual(sanitizeAnalyticsParams(sinCantidad), sinCantidad);
});

test('resolves, sorts and extends the size lines of one color', () => {
  const estandar = GAMAS_GLOMEX.find(({ slug }) => slug === 'estandar');
  const hazy = GAMAS_GLOMEX.find(({ slug }) => slug === 'hazy');
  assert.deepEqual(resolverLineas(estandar, undefined), L12);
  assert.deepEqual(resolverLineas(estandar, []), L12);
  // Medidas inválidas o repetidas se quitan (gana la primera); cantidades inválidas → null.
  assert.deepEqual(
    resolverLineas(estandar, [L('10"', 50), L('7"', 3), L('10"', 9), L('5"', 0)]),
    [L('10"', 50), L('5"')],
  );
  assert.deepEqual(ordenarLineas(estandar, [L('12"', 50), L('5"', 100), L('10"')]), [L('5"', 100), L('10"'), L('12"', 50)]);
  assert.equal(siguienteMedida(estandar, L12), '5"');
  assert.equal(siguienteMedida(estandar, [L('12"'), L('5"')]), '10"');
  assert.equal(siguienteMedida(estandar, ['5"', '10"', '12"', '18"', '36"'].map((m) => L(m))), null);
  assert.equal(siguienteMedida(hazy, L12), null);
  assert.equal(textoResumenLineas(3, 5), '3 colores · 5 medidas');
  assert.equal(textoResumenLineas(1, 1), '1 color · 1 medida');
});

test('parses several sizes of the same color, ignoring repeated sizes', () => {
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'ES-02:12:50,ES-02:5:100,re-21,ES-02:10:50'), {
    claves: ['estandar/rojo', 'retro/marfil'],
    desconocidos: [],
    lineas: {
      'estandar/rojo': [L('5"', 100), L('10"', 50), L('12"', 50)],
      'retro/marfil': L12,
    },
  });
  // Misma medida repetida → se ignora (gana la primera). Sin medida o con una
  // medida inválida → la de por defecto, que cuenta como repetida si ya estaba.
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'ES-02:5:100,ES-02:5:7,ES-02,ES-02:12:9,ES-02:7:3').lineas, {
    'estandar/rojo': [L('5"', 100), L('12"')],
  });
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'ES-02,ES-02').lineas, { 'estandar/rojo': L12 });
  // Hazy solo tiene 12": otra medida cae en 12" y se ignora como repetida.
  assert.deepEqual(parsearCodigosColores(GAMAS_GLOMEX, 'HZ-01:12:20,HZ-01:18:5').lineas, {
    'hazy/gris-humo': [L('12"', 20)],
  });
});

test('builds one link entry per color and size and round-trips through the parser', () => {
  const claves = ['estandar/rojo', 'chrome/dorado-mate', 'retro/marfil'];
  const lineas = {
    // En el orden en que el cliente las agregó; el link sale en el orden de la gama.
    'estandar/rojo': [L('12"', 50), L('5"', 100), L('10"', 50)],
    'chrome/dorado-mate': [L('18"'), L('12"')],
  };
  const entradas = entradasLinkColores(GAMAS_GLOMEX, claves, lineas);
  const link = construirLinkColores('https://example.com', entradas);
  assert.equal(
    link,
    'https://example.com/?colores=ES-02:5:100,ES-02:10:50,ES-02:12:50,CH-33,CH-33:18,RE-21#colores',
  );
  const leido = parsearCodigosColores(GAMAS_GLOMEX, new URL(link).searchParams.get('colores'));
  assert.deepEqual(leido.claves, claves);
  assert.deepEqual(leido.lineas, {
    'estandar/rojo': [L('5"', 100), L('10"', 50), L('12"', 50)],
    'chrome/dorado-mate': [L('12"'), L('18"')],
    'retro/marfil': L12,
  });
  // Ida y vuelta otra vez: mismo estado.
  const otraVez = construirLinkColores('https://example.com', entradasLinkColores(GAMAS_GLOMEX, leido.claves, leido.lineas));
  assert.equal(otraVez, link);
});

test('builds the message with one line per size of the same color, all marked when sold out', () => {
  const estandar = GAMAS_GLOMEX.find(({ slug }) => slug === 'estandar');
  const lineasRojo = ordenarLineas(estandar, [L('12"', 50), L('5"', 100), L('10"')]);
  const mensaje = construirMensajeColores([
    ...lineasRojo.map((linea) => ({ gama: 'Estándar', nombre: 'Rojo', codigo: 'ES-02', ...linea })),
    ...[L('5"', 1), L('18"')].map((linea) => ({
      gama: 'Estándar', nombre: 'Rosa pink', codigo: 'ES-05', ...linea, agotado: true,
    })),
  ]);
  assert.equal(mensaje, [
    'Hola, me interesan estos colores de globos Glomex:',
    '• Estándar · Rojo (ES-02) — 5" × 100 pzas',
    '• Estándar · Rojo (ES-02) — 10" × cantidad por definir',
    '• Estándar · Rojo (ES-02) — 12" × 50 pzas',
    '• Estándar · Rosa pink (ES-05) — 5" × 1 pza (agotado)',
    '• Estándar · Rosa pink (ES-05) — 18" × cantidad por definir (agotado)',
  ].join('\n'));
});

test('finds the next and previous gama in catalog order (TAREA-034)', () => {
  const gamas = [{ slug: 'estandar' }, { slug: 'pastel' }, { slug: 'hazy' }];
  assert.equal(siguienteGama(gamas, 'estandar').slug, 'pastel');
  assert.equal(siguienteGama(gamas, 'pastel').slug, 'hazy');
  assert.equal(siguienteGama(gamas, 'hazy'), null);
  assert.equal(gamaAnterior(gamas, 'estandar'), null);
  assert.equal(gamaAnterior(gamas, 'hazy').slug, 'pastel');
  // Un slug que no existe cuenta como la primera gama, igual que resolverGama.
  assert.equal(siguienteGama(gamas, 'nada').slug, 'pastel');
  assert.equal(gamaAnterior(gamas, 'nada'), null);
  assert.equal(siguienteGama([], 'estandar'), null);
  assert.equal(gamaAnterior(undefined, 'estandar'), null);
  assert.equal(siguienteGama(GAMAS_GLOMEX, 'hazy'), null);
  assert.equal(siguienteGama(GAMAS_GLOMEX, 'estandar').slug, 'pastel');
});

test('centers a tab in its scrolling row without passing the edges (TAREA-034)', () => {
  // Fila de 300 px visibles y 600 de contenido.
  assert.equal(desplazamientoCentrado({ inicio: 0, ancho: 100, anchoVisible: 300, anchoTotal: 600 }), 0);
  assert.equal(desplazamientoCentrado({ inicio: 250, ancho: 100, anchoVisible: 300, anchoTotal: 600 }), 150);
  assert.equal(desplazamientoCentrado({ inicio: 520, ancho: 80, anchoVisible: 300, anchoTotal: 600 }), 300);
  // Sin scroll (todo cabe) siempre 0.
  assert.equal(desplazamientoCentrado({ inicio: 200, ancho: 80, anchoVisible: 600, anchoTotal: 500 }), 0);
});

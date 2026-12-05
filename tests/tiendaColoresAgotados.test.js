import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLORES_AGOTADOS_KEY,
  parseColoresAgotados,
  serializeColoresAgotados,
  toggleCodigo,
  mismaLista,
  filtrarGamas,
  textoContador,
} from '../src/pages/admin/tienda/tiendaColoresAgotados.js';
import { GAMAS_GLOMEX } from '../src/data/coloresGlomex.js';

test('uses the colores_agotados config key', () => {
  assert.equal(COLORES_AGOTADOS_KEY, 'colores_agotados');
});

test('parses stored values in array, comma text and JSON text formats', () => {
  assert.deepEqual(parseColoresAgotados(['ch-33', ' ES-01 ', 'CH-33', '']), ['CH-33', 'ES-01']);
  assert.deepEqual(parseColoresAgotados('CH-33, es-01,,'), ['CH-33', 'ES-01']);
  assert.deepEqual(parseColoresAgotados('["PA-02","CH-33"]'), ['CH-33', 'PA-02']);
  assert.deepEqual(parseColoresAgotados(null), []);
  assert.deepEqual(parseColoresAgotados(undefined), []);
  assert.deepEqual(parseColoresAgotados(''), []);
  assert.deepEqual(parseColoresAgotados({}), []);
  assert.deepEqual(parseColoresAgotados(42), []);
});

test('serializes to a sorted unique array for the JSONB column', () => {
  assert.deepEqual(serializeColoresAgotados(['ES-02', 'ch-33', 'ES-02']), ['CH-33', 'ES-02']);
  assert.deepEqual(serializeColoresAgotados([]), []);
});

test('toggles a code on and off without mutating the input', () => {
  const inicial = ['ES-01'];
  const conCodigo = toggleCodigo(inicial, 'ch-33');
  assert.deepEqual(conCodigo, ['CH-33', 'ES-01']);
  assert.deepEqual(inicial, ['ES-01']);
  assert.deepEqual(toggleCodigo(conCodigo, 'CH-33'), ['ES-01']);
  assert.deepEqual(toggleCodigo(conCodigo, '  '), ['CH-33', 'ES-01']);
});

test('compares lists ignoring order and case', () => {
  assert.equal(mismaLista(['a-1', 'B-2'], ['B-2', 'A-1']), true);
  assert.equal(mismaLista(['A-1'], ['A-1', 'B-2']), false);
  assert.equal(mismaLista([], null), true);
});

test('filters gamas by color name (accent-insensitive) or code', () => {
  const porNombre = filtrarGamas(GAMAS_GLOMEX, 'rosa bebe');
  assert.ok(porNombre.length >= 1);
  assert.ok(porNombre.every((g) => g.colores.length > 0));
  assert.ok(porNombre.some((g) => g.colores.some((c) => c.codigo === 'ES-04')));

  const porCodigo = filtrarGamas(GAMAS_GLOMEX, 'es-04');
  assert.equal(porCodigo.length, 1);
  assert.deepEqual(porCodigo[0].colores.map((c) => c.codigo), ['ES-04']);

  assert.equal(filtrarGamas(GAMAS_GLOMEX, '   '), GAMAS_GLOMEX);
  assert.deepEqual(filtrarGamas(GAMAS_GLOMEX, 'zzz-no-existe'), []);
});

test('builds the counter text in Spanish', () => {
  assert.equal(textoContador(0), 'Ningún color agotado');
  assert.equal(textoContador(1), '1 color agotado');
  assert.equal(textoContador(3), '3 colores agotados');
});

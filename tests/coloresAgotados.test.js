import assert from 'node:assert/strict';
import test from 'node:test';
import { parsearColoresAgotados } from '../src/lib/coloresAgotados.js';

const comoLista = (set) => [...set];

test('parses sold-out codes from a JSON array, a JSON string or a comma list', () => {
  assert.deepEqual(comoLista(parsearColoresAgotados(['ch-33', ' ES-05 ', 'ch-33'])), ['CH-33', 'ES-05']);
  assert.deepEqual(comoLista(parsearColoresAgotados('["ch-33","re-21"]')), ['CH-33', 'RE-21']);
  assert.deepEqual(comoLista(parsearColoresAgotados(' ch-33, re-21 ,,es-05 ')), ['CH-33', 'RE-21', 'ES-05']);
  assert.deepEqual(comoLista(parsearColoresAgotados('CH-33')), ['CH-33']);
});

test('returns an empty set for anything else', () => {
  for (const valor of [null, undefined, '', '   ', '[mal json', 42, { codigos: ['CH-33'] }, true]) {
    const resultado = parsearColoresAgotados(valor);
    assert.ok(resultado instanceof Set);
    assert.equal(resultado.size, 0, JSON.stringify(valor));
  }
  assert.deepEqual(comoLista(parsearColoresAgotados(['CH-33', 7, null, ''])), ['CH-33']);
});

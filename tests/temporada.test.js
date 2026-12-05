import assert from 'node:assert/strict';
import test from 'node:test';
import { leerTemporadaForzada, normalizarForzado, temporadaActiva } from '../src/data/temporada.js';

const fecha = (y, m, d, h = 12) => new Date(y, m - 1, d, h);

test('temporadaActiva: navidad del 15 de noviembre al 6 de enero, inclusive', () => {
  assert.equal(temporadaActiva(fecha(2026, 11, 14, 23), null), null);
  assert.equal(temporadaActiva(fecha(2026, 11, 15, 0), null), 'navidad');
  assert.equal(temporadaActiva(fecha(2026, 12, 4), null), 'navidad');
  assert.equal(temporadaActiva(fecha(2026, 12, 31, 23), null), 'navidad');
  // Cambio de año
  assert.equal(temporadaActiva(fecha(2027, 1, 1, 0), null), 'navidad');
  assert.equal(temporadaActiva(fecha(2027, 1, 6, 23), null), 'navidad');
  assert.equal(temporadaActiva(fecha(2027, 1, 7, 0), null), null);
  assert.equal(temporadaActiva(fecha(2027, 7, 15), null), null);
  assert.equal(temporadaActiva(fecha(2027, 10, 31), null), null);
});

test('temporadaActiva: el valor forzado gana sobre la fecha', () => {
  assert.equal(temporadaActiva(fecha(2027, 7, 15), 'navidad'), 'navidad');
  assert.equal(temporadaActiva(fecha(2026, 12, 24), 'off'), null);
  assert.equal(temporadaActiva(fecha(2026, 12, 24), 'OFF '), null);
  assert.equal(temporadaActiva(fecha(2027, 7, 15), 'halloween'), null);
  assert.equal(temporadaActiva(fecha(2026, 12, 24), 'otra'), 'navidad');
});

test('normalizarForzado acepta solo temporadas conocidas u off', () => {
  assert.equal(normalizarForzado('Navidad'), 'navidad');
  assert.equal(normalizarForzado('off'), 'off');
  assert.equal(normalizarForzado(''), null);
  assert.equal(normalizarForzado(undefined), null);
  assert.equal(normalizarForzado('<script>'), null);
});

function fakeWindow(search, stored = null) {
  const store = new Map(stored ? [['fp-temporada', stored]] : []);
  return {
    location: { search },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    store,
  };
}

test('leerTemporadaForzada usa la URL, la recuerda y luego lee sessionStorage', () => {
  const win = fakeWindow('?temporada=navidad');
  assert.equal(leerTemporadaForzada(win), 'navidad');
  assert.equal(win.store.get('fp-temporada'), 'navidad');
  win.location.search = '';
  assert.equal(leerTemporadaForzada(win), 'navidad');
  win.location.search = '?temporada=off';
  assert.equal(leerTemporadaForzada(win), 'off');
  assert.equal(leerTemporadaForzada(fakeWindow('?temporada=xyz')), null);
  assert.equal(leerTemporadaForzada(undefined), null);
  assert.equal(leerTemporadaForzada({ location: { search: '' }, get sessionStorage() { throw new Error('blocked'); } }), null);
});

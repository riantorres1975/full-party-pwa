import assert from 'node:assert/strict';
import test from 'node:test';
import { claveImagen, crearPrecargador } from '../src/utils/precargaImagenes.js';

// Programador y cargador falsos: nada corre hasta que la prueba lo pide.
function entorno(lote = 2) {
  const programados = [];
  const cargando = [];
  const precargador = crearPrecargador({
    lote,
    programar: (fn) => programados.push(fn),
    cargar: (item, listo) => cargando.push({ item, listo }),
  });
  const correrIdle = () => programados.splice(0).forEach((fn) => fn());
  const terminar = () => cargando.splice(0).forEach(({ listo }) => listo());
  return { precargador, programados, cargando, correrIdle, terminar };
}

const foto = (n) => ({ src: `/f${n}.webp`, srcSet: `/f${n}-320.webp 320w, /f${n}.webp 480w`, sizes: '33vw' });

test('uses the srcset as the image key, or the src without one', () => {
  assert.equal(claveImagen(foto(1)), '/f1-320.webp 320w, /f1.webp 480w');
  assert.equal(claveImagen({ src: '/grande.webp' }), '/grande.webp');
});

test('preloads in small batches, only when idle and after the previous batch finishes', () => {
  const { precargador, programados, cargando, correrIdle, terminar } = entorno(2);
  assert.equal(precargador.precargar([foto(1), foto(2), foto(3), foto(4), foto(5)]), 5);
  // Nada se descarga hasta el momento libre.
  assert.equal(cargando.length, 0);
  assert.equal(programados.length, 1);
  correrIdle();
  assert.deepEqual(cargando.map(({ item }) => item.src), ['/f1.webp', '/f2.webp']);
  // Con un lote en vuelo no se programa otro.
  assert.equal(programados.length, 0);
  terminar();
  assert.equal(programados.length, 1);
  correrIdle();
  assert.deepEqual(cargando.map(({ item }) => item.src), ['/f3.webp', '/f4.webp']);
  terminar();
  correrIdle();
  assert.deepEqual(cargando.map(({ item }) => item.src), ['/f5.webp']);
  terminar();
  assert.equal(programados.length, 0);
  assert.equal(precargador.pendientes, 0);
});

test('never asks twice for the same image and puts urgent ones first', () => {
  const { precargador, cargando, correrIdle } = entorno(2);
  precargador.precargar([foto(1), foto(2), foto(3)]);
  assert.equal(precargador.precargar([foto(1), foto(2)]), 0);
  // El chip que el cliente tocó va antes que el resto de la cola.
  assert.equal(precargador.precargar([foto(9), foto(3)], { primero: true }), 1);
  correrIdle();
  assert.deepEqual(cargando.map(({ item }) => item.src), ['/f9.webp', '/f1.webp']);
  assert.equal(precargador.pendientes, 2);
});

test('a failed or repeated "done" signal does not stall or double count the queue', () => {
  const { precargador, programados, cargando, correrIdle } = entorno(1);
  precargador.precargar([foto(1), foto(2)]);
  correrIdle();
  const [{ listo }] = cargando.splice(0);
  listo();
  listo();
  assert.equal(programados.length, 1);
  correrIdle();
  assert.deepEqual(cargando.map(({ item }) => item.src), ['/f2.webp']);
  assert.equal(precargador.precargar([null, undefined, {}]), 0);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  dimensionesReducidas,
  escalaPantallaImagen,
  limitarRecuadro,
  minimoEnImagen,
  moverRecuadro,
  recuadroConTecla,
  recuadroEnPantalla,
  recuadroEntero,
  recuadroInicial,
  redimensionarRecuadro,
} from '../src/utils/recorteFoto.js';

const LIMITES = { ancho: 1000, alto: 800 };
const MINIMO = { w: 100, h: 100 };

test('reduces the longest side to 1600 px without enlarging small photos', () => {
  assert.deepEqual(dimensionesReducidas(4000, 3000), { ancho: 1600, alto: 1200 });
  assert.deepEqual(dimensionesReducidas(3024, 4032), { ancho: 1200, alto: 1600 });
  assert.deepEqual(dimensionesReducidas(800, 600), { ancho: 800, alto: 600 });
  assert.deepEqual(dimensionesReducidas(1600, 1600), { ancho: 1600, alto: 1600 });
  assert.deepEqual(dimensionesReducidas(10000, 10), { ancho: 1600, alto: 2 });
  assert.deepEqual(dimensionesReducidas(0, 600), { ancho: 0, alto: 0 });
  assert.deepEqual(dimensionesReducidas(NaN, 600), { ancho: 0, alto: 0 });
});

test('screen/image scale converts screen pixels to image pixels and back', () => {
  assert.equal(escalaPantallaImagen(400, 1600), 4);
  assert.equal(escalaPantallaImagen(800, 400), 0.5);
  assert.equal(escalaPantallaImagen(0, 1600), 1);
  assert.deepEqual(recuadroEnPantalla({ x: 400, y: 200, w: 800, h: 400 }, 4), { x: 100, y: 50, w: 200, h: 100 });
  assert.deepEqual(minimoEnImagen(64, 4, LIMITES), { w: 256, h: 256 });
  // El mínimo nunca pasa del tamaño de la imagen.
  assert.deepEqual(minimoEnImagen(64, 20, LIMITES), { w: 1000, h: 800 });
});

test('initial box is centered and covers 80% by default', () => {
  assert.deepEqual(recuadroInicial(LIMITES), { x: 100, y: 80, w: 800, h: 640 });
  assert.deepEqual(recuadroInicial(LIMITES, 1), { x: 0, y: 0, w: 1000, h: 800 });
});

test('limitarRecuadro keeps the box inside the image and above the minimum', () => {
  assert.deepEqual(limitarRecuadro({ x: -50, y: -20, w: 200, h: 200 }, LIMITES, MINIMO), { x: 0, y: 0, w: 200, h: 200 });
  assert.deepEqual(limitarRecuadro({ x: 950, y: 750, w: 200, h: 200 }, LIMITES, MINIMO), { x: 800, y: 600, w: 200, h: 200 });
  assert.deepEqual(limitarRecuadro({ x: 10, y: 10, w: 20, h: 5 }, LIMITES, MINIMO), { x: 10, y: 10, w: 100, h: 100 });
  assert.deepEqual(limitarRecuadro({ x: 10, y: 10, w: 5000, h: 5000 }, LIMITES, MINIMO), { x: 0, y: 0, w: 1000, h: 800 });
});

test('moving keeps the size and stops at the edges', () => {
  const caja = { x: 100, y: 100, w: 200, h: 200 };
  assert.deepEqual(moverRecuadro(caja, 50, -30, LIMITES), { x: 150, y: 70, w: 200, h: 200 });
  assert.deepEqual(moverRecuadro(caja, -500, -500, LIMITES), { x: 0, y: 0, w: 200, h: 200 });
  assert.deepEqual(moverRecuadro(caja, 5000, 5000, LIMITES), { x: 800, y: 600, w: 200, h: 200 });
});

test('resizing from a corner keeps the opposite corner fixed', () => {
  const caja = { x: 200, y: 200, w: 400, h: 300 };
  assert.deepEqual(redimensionarRecuadro(caja, 'se', 100, 50, LIMITES, MINIMO), { x: 200, y: 200, w: 500, h: 350 });
  assert.deepEqual(redimensionarRecuadro(caja, 'nw', -100, -50, LIMITES, MINIMO), { x: 100, y: 150, w: 500, h: 350 });
  assert.deepEqual(redimensionarRecuadro(caja, 'ne', 50, 20, LIMITES, MINIMO), { x: 200, y: 220, w: 450, h: 280 });
  assert.deepEqual(redimensionarRecuadro(caja, 'sw', 30, -40, LIMITES, MINIMO), { x: 230, y: 200, w: 370, h: 260 });
});

test('resizing stops at the image edges and at the minimum size', () => {
  const caja = { x: 200, y: 200, w: 400, h: 300 };
  assert.deepEqual(redimensionarRecuadro(caja, 'se', 5000, 5000, LIMITES, MINIMO), { x: 200, y: 200, w: 800, h: 600 });
  assert.deepEqual(redimensionarRecuadro(caja, 'nw', -5000, -5000, LIMITES, MINIMO), { x: 0, y: 0, w: 600, h: 500 });
  // Encoger de más deja el mínimo, anclado en la esquina opuesta.
  assert.deepEqual(redimensionarRecuadro(caja, 'se', -5000, -5000, LIMITES, MINIMO), { x: 200, y: 200, w: 100, h: 100 });
  assert.deepEqual(redimensionarRecuadro(caja, 'nw', 5000, 5000, LIMITES, MINIMO), { x: 500, y: 400, w: 100, h: 100 });
});

test('keyboard: arrows move, Shift+arrows resize from the bottom-right corner', () => {
  const caja = { x: 200, y: 200, w: 400, h: 300 };
  const opciones = { paso: 10, limites: LIMITES, minimo: MINIMO };
  assert.deepEqual(recuadroConTecla(caja, 'ArrowRight', opciones), { x: 210, y: 200, w: 400, h: 300 });
  assert.deepEqual(recuadroConTecla(caja, 'ArrowUp', opciones), { x: 200, y: 190, w: 400, h: 300 });
  assert.deepEqual(recuadroConTecla(caja, 'ArrowRight', { ...opciones, shift: true }), { x: 200, y: 200, w: 410, h: 300 });
  assert.deepEqual(recuadroConTecla(caja, 'ArrowUp', { ...opciones, shift: true }), { x: 200, y: 200, w: 400, h: 290 });
  assert.equal(recuadroConTecla(caja, 'Enter', opciones), null);
});

test('recuadroEntero rounds to whole pixels inside the image', () => {
  assert.deepEqual(recuadroEntero({ x: 10.4, y: 20.6, w: 100.5, h: 50.2 }, LIMITES), { x: 10, y: 21, w: 101, h: 50 });
  assert.deepEqual(recuadroEntero({ x: 999.7, y: 0, w: 10, h: 10 }, LIMITES), { x: 999, y: 0, w: 1, h: 10 });
});

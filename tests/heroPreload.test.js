import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');

// TAREA-026: si el preload de index.html no coincide con la <img> del hero, el navegador baja la imagen dos veces.
test('hero preload in index.html matches HeroPartyStage srcSet and sizes', () => {
  const html = read('index.html');
  const hero = read('src/components/landing/HeroPartyStage.jsx');
  const srcset = html.match(/setAttribute\('imagesrcset', '([^']+)'\)/)?.[1];
  const sizes = html.match(/setAttribute\('imagesizes', '([^']+)'\)/)?.[1];
  assert.ok(srcset && sizes, 'index.html sin preload del hero');
  assert.equal(hero.match(/srcSet="([^"]+)"/)?.[1], srcset);
  assert.equal(hero.match(/sizes="([^"]+)"/)?.[1], sizes);
  assert.match(hero, /fetchPriority="high"/);
});

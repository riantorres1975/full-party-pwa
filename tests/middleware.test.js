import test from 'node:test';
import assert from 'node:assert/strict';
import middleware, { previewRewriteUrl } from '../middleware.js';

const URL_COLORES = 'https://www.fullpartyuruapan.com.mx/?colores=CH-33,RE-21:12:50';

test('bots de vista previa con ?colores= se reescriben a la función', () => {
  assert.equal(
    previewRewriteUrl(URL_COLORES, 'WhatsApp/2.23.20 A'),
    'https://www.fullpartyuruapan.com.mx/api/colores-preview?colores=CH-33%2CRE-21%3A12%3A50',
  );
  assert.ok(previewRewriteUrl(URL_COLORES, 'facebookexternalhit/1.1'));
});

test('personas, buscadores y URLs sin colores siguen normal', () => {
  assert.equal(previewRewriteUrl(URL_COLORES, 'Mozilla/5.0 (iPhone) Safari/604.1'), null);
  assert.equal(previewRewriteUrl(URL_COLORES, 'Googlebot/2.1'), null);
  assert.equal(previewRewriteUrl('https://x.mx/', 'WhatsApp/2.23'), null);
});

test('el middleware responde con el header de rewrite solo para bots', () => {
  const req = (ua) => new Request(URL_COLORES, { headers: { 'user-agent': ua } });
  assert.match(middleware(req('WhatsApp/2.23')).headers.get('x-middleware-rewrite'), /\/api\/colores-preview\?colores=/);
  assert.equal(middleware(req('Mozilla/5.0 Chrome/120')), undefined);
});

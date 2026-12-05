import assert from 'node:assert/strict';
import test from 'node:test';
import coloresPreviewHandler, {
  buildColoresPreviewHtml,
  parseColores,
  readColoresParam,
} from '../api/colores-preview.js';

const ORIGIN = 'https://www.fullpartyuruapan.com.mx';

test('parses codes, ignoring size, quantity, unknown codes and duplicates', () => {
  const colores = parseColores('ch-33,RE-21:12:50,XX-99,ES-05,ES-05:10, <script>');
  assert.deepEqual(
    colores.map(({ gama, color }) => `${gama.slug}/${color.codigo}`),
    ['chrome/CH-33', 'retro/RE-21', 'estandar/ES-05'],
  );
  assert.deepEqual(parseColores(''), []);
  assert.deepEqual(parseColores(undefined), []);
});

test('builds the color proposal preview with names, first photo and real link', () => {
  const html = buildColoresPreviewHtml('CH-33,RE-21:12:50,ES-05', { siteOrigin: ORIGIN });
  const [first, second, third] = parseColores('CH-33,RE-21,ES-05');
  const expected = [first, second, third].map(({ gama, color }) => `${color.nombre} (${gama.nombre})`).join(', ');

  assert.match(html, /property="og:title" content="Propuesta de colores · Full Party"/);
  assert.ok(html.includes(`property="og:description" content="${expected}"`));
  assert.ok(html.includes(`property="og:image" content="${ORIGIN}/colores/glomex/chrome/${first.color.slug}.webp"`));
  assert.ok(html.includes(`property="og:url" content="${ORIGIN}/?colores=CH-33%2CRE-21%3A12%3A50%2CES-05"`));
  assert.ok(html.includes(`url=${ORIGIN}/?colores=CH-33%2CRE-21%3A12%3A50%2CES-05#colores`));
});

test('escapes the raw value and truncates long descriptions', () => {
  const html = buildColoresPreviewHtml('ES-01,"><script>alert(1)</script>', { siteOrigin: ORIGIN });
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(!html.includes('"><script>'));

  const many = parseColores(Array.from({ length: 40 }, (_, i) => `HZ-${String(i + 1).padStart(2, '0')}`).join(','));
  assert.ok(many.length > 10);
  const longHtml = buildColoresPreviewHtml(many.map(({ color }) => color.codigo).join(','), { siteOrigin: ORIGIN });
  const description = longHtml.match(/property="og:description" content="([^"]*)"/)[1];
  assert.ok(description.length <= 200);
  assert.ok(description.endsWith('...'));
});

test('falls back to the generic site preview when no code is valid', () => {
  for (const raw of ['', 'XX-01,ZZ', ':12:50']) {
    const html = buildColoresPreviewHtml(raw, { siteOrigin: ORIGIN });
    assert.ok(!html.includes('Propuesta de colores'));
    assert.ok(html.includes(`property="og:image" content="${ORIGIN}/og-image.jpg"`));
    assert.ok(html.includes(`property="og:url" content="${ORIGIN}/"`));
  }
});

test('reads the query value from a string or an array', () => {
  assert.equal(readColoresParam({ colores: 'CH-33' }), 'CH-33');
  assert.equal(readColoresParam({ colores: ['CH-33', 'ES-05'] }), 'CH-33,ES-05');
  assert.equal(readColoresParam({}), '');
  assert.equal(readColoresParam(undefined), '');
});

function mockResponse() {
  const headers = new Map();
  return {
    headers,
    statusCode: 200,
    body: undefined,
    setHeader(name, value) { headers.set(name.toLowerCase(), value); },
    status(code) { this.statusCode = code; return this; },
    send(value) { this.body = value; return this; },
    end() { return this; },
  };
}

test('handler serves HTML to crawlers and redirects browsers to the landing', () => {
  const crawler = mockResponse();
  coloresPreviewHandler({
    method: 'GET',
    query: { colores: 'CH-33' },
    headers: { 'user-agent': 'WhatsApp/2.24.7 A' },
  }, crawler);
  assert.equal(crawler.statusCode, 200);
  assert.equal(crawler.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.match(crawler.body, /Propuesta de colores/);

  const browser = mockResponse();
  coloresPreviewHandler({
    method: 'GET',
    query: { colores: 'CH-33' },
    headers: { 'user-agent': 'Mozilla/5.0 (iPhone) Safari/604.1' },
  }, browser);
  assert.equal(browser.statusCode, 307);
  assert.equal(browser.headers.get('location'), `${ORIGIN}/?colores=CH-33#colores`);

  const post = mockResponse();
  coloresPreviewHandler({ method: 'POST', query: {}, headers: {} }, post);
  assert.equal(post.statusCode, 405);
});

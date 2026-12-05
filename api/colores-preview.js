// Vista previa social de los links de propuesta de colores (/?colores=...).
// vercel.json solo reescribe aquí cuando la petición trae ?colores= y el
// user-agent es un crawler de vista previa; los visitantes reciben index.html.
import { GAMAS_GLOMEX, imagenColor } from '../src/data/coloresGlomex.js';
import { escapeHtml, shouldServePreviewHtml } from './product-preview.js';

const DEFAULT_SITE_URL = 'https://www.fullpartyuruapan.com.mx';
const TITLE = 'Propuesta de colores · Full Party';
const GENERIC_TITLE = 'Full Party Uruapan — Artículos para Fiesta al Mayoreo en Uruapan';
const GENERIC_DESCRIPTION = '+500 productos: globos Glomex, cortinas de lluvia, guirnaldas, velas y sets. Mayoreo y menudeo. Envíos a todo México. Pedidos por WhatsApp.';
const MAX_DESCRIPTION = 200;
const MAX_TOKENS = 100;
const MAX_RAW_LENGTH = 1000;

const COLORES_POR_CODIGO = new Map(
  GAMAS_GLOMEX.flatMap((gama) => gama.colores.map((color) => [color.codigo.toUpperCase(), { gama, color }])),
);

function getSiteOrigin() {
  const configuredUrl = process.env.SITE_URL || process.env.VITE_SITE_URL || DEFAULT_SITE_URL;
  try {
    const url = new URL(configuredUrl);
    return ['http:', 'https:'].includes(url.protocol) ? url.origin : DEFAULT_SITE_URL;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

function truncate(value, maxLength = MAX_DESCRIPTION) {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 3).trimEnd()}...`;
}

/** Valor crudo de ?colores= (string o arreglo), acotado. */
export function readColoresParam(query) {
  const raw = query?.colores;
  const value = Array.isArray(raw) ? raw.join(',') : (typeof raw === 'string' ? raw : '');
  return value.slice(0, MAX_RAW_LENGTH);
}

/**
 * Colores válidos de un valor `CODIGO[:medida[:cantidad]],...`, sin repetir y
 * en orden. Ignora medida, cantidad y códigos desconocidos.
 */
export function parseColores(raw) {
  const vistos = new Set();
  const resultado = [];
  String(raw ?? '').split(',').slice(0, MAX_TOKENS).forEach((token) => {
    const codigo = token.split(':')[0].trim().toUpperCase();
    const entrada = COLORES_POR_CODIGO.get(codigo);
    if (!entrada || vistos.has(codigo)) return;
    vistos.add(codigo);
    resultado.push(entrada);
  });
  return resultado;
}

export function buildColoresPreviewHtml(raw, { siteOrigin = DEFAULT_SITE_URL } = {}) {
  const colores = parseColores(raw);
  const valid = colores.length > 0;
  const landingUrl = new URL('/', siteOrigin);
  if (valid) landingUrl.searchParams.set('colores', String(raw));
  const shareUrl = landingUrl.toString();
  const targetUrl = valid ? `${shareUrl}#colores` : shareUrl;

  const title = valid ? TITLE : GENERIC_TITLE;
  const description = valid
    ? truncate(colores.map(({ gama, color }) => `${color.nombre} (${gama.nombre})`).join(', '))
    : GENERIC_DESCRIPTION;
  const imageUrl = valid
    ? new URL(imagenColor(colores[0].gama.slug, colores[0].color), siteOrigin).toString()
    : new URL('/og-image.jpg', siteOrigin).toString();
  const imageAlt = valid ? `${colores[0].color.nombre} (${colores[0].gama.nombre})` : 'Full Party Uruapan';

  return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="noindex">
  <meta property="og:locale" content="es_MX">
  <meta property="og:site_name" content="Full Party Uruapan">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(shareUrl)}">
  <meta property="og:image" content="${escapeHtml(imageUrl)}">
  <meta property="og:image:alt" content="${escapeHtml(imageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}">
  <meta http-equiv="refresh" content="0;url=${escapeHtml(targetUrl)}">
</head>
<body>
  <p><a href="${escapeHtml(targetUrl)}">${escapeHtml(title)}</a></p>
</body>
</html>`;
}

export default function handler(request, response) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.setHeader('Allow', 'GET, HEAD');
    return response.status(405).send('Método no permitido');
  }

  const siteOrigin = getSiteOrigin();
  const raw = readColoresParam(request.query);
  const userAgent = request.headers?.['user-agent'] || '';

  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('CDN-Cache-Control', 'no-store');

  if (!shouldServePreviewHtml(userAgent)) {
    const target = new URL('/', siteOrigin);
    if (raw) target.searchParams.set('colores', raw);
    response.statusCode = 307;
    response.setHeader('Location', `${target.toString()}#colores`);
    return response.end();
  }

  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  const html = buildColoresPreviewHtml(raw, { siteOrigin });
  return request.method === 'HEAD' ? response.end() : response.send(html);
}

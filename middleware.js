// Vercel Routing Middleware (TAREA-023).
// Los rewrites de vercel.json no aplican a "/" porque index.html existe como archivo
// estático; el middleware corre antes del filesystem. Solo los bots de vista previa
// (WhatsApp, Facebook, Telegram…) con ?colores= reciben el HTML con og:*; las personas
// y los buscadores siguen recibiendo la SPA sin cambios.

export const config = { matcher: '/', runtime: 'nodejs' };

const PREVIEW_BOT_RE = /(facebookexternalhit|facebot|whatsapp|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|pinterest|applebot|duckduckbot|embedly|quora link preview|vkshare)/i;

export function previewRewriteUrl(url, userAgent = '') {
  const { searchParams, origin } = new URL(url);
  const colores = searchParams.get('colores');
  if (!colores || !PREVIEW_BOT_RE.test(userAgent)) return null;
  return `${origin}/api/colores-preview?colores=${encodeURIComponent(colores)}`;
}

export default function middleware(request) {
  const destino = previewRewriteUrl(request.url, request.headers.get('user-agent') || '');
  if (!destino) return undefined; // continúa normal
  return new Response(null, { headers: { 'x-middleware-rewrite': destino } });
}

import { expect, test } from '@playwright/test';
import { CATALOGO_PWA_ACTIVO, COLOR_CATALOG_PATH } from '../../src/data/siteLinks.js';

// TAREA-020: con CATALOGO_PWA_ACTIVO=false el sitio público no debe enlazar al
// catálogo PWA (/catalogo). La ruta sigue existiendo; sus pruebas están en
// public-catalog.spec.js y navegan directo a la URL.

const PAGINAS = ['/', '/como-funciona', '/destacados', '/blog'];

test.skip(CATALOGO_PWA_ACTIVO, 'El catálogo PWA está activo: sus enlaces públicos son esperados');

test.beforeEach(async ({ page }) => {
  // Sin backend: cualquier llamada a Supabase responde vacía.
  await page.route('https://placeholder.supabase.co/**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: '[]',
  }));
});

for (const ruta of PAGINAS) {
  test(`no muestra enlaces a /catalogo en ${ruta}`, async ({ page }) => {
    await page.goto(ruta);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Abre el menú móvil para revisar también sus enlaces.
    const toggle = page.getByRole('button', { name: 'Abrir menú' });
    if (await toggle.isVisible()) await toggle.click();

    // Recorre la página para que se monten las secciones diferidas.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);

    await expect(page.locator('a[href^="/catalogo"]')).toHaveCount(0);
  });
}

test('los CTA del catálogo llevan al catálogo de colores', async ({ page }) => {
  await page.goto('/');
  const cta = page.getByRole('link', { name: 'Ver catálogo de colores' }).first();
  await expect(cta).toHaveAttribute('href', COLOR_CATALOG_PATH);
  await expect(page.getByRole('searchbox', { name: 'Buscar productos' })).toHaveCount(0);
});

test('el hero no promete pedido en línea (TAREA-033)', async ({ page }) => {
  await page.goto('/');
  const copy = page.locator('.lp-hero-copy');
  await expect(copy).toContainText('Compra por pieza o al mayoreo y arma tu lista para pedirla por WhatsApp.');
  await expect(copy).not.toContainText('en línea');
});

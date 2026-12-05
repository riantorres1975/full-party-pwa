import { expect, test } from '@playwright/test';

// Temporada navideña (TAREA-031). Ningún test depende de la fecha real:
// se usa ?temporada=navidad|off o un reloj fijo (page.clock).

const MENSAJE = 'Hola, me interesan los globos de temporada navideña';
// Recursos que solo deben descargarse en temporada.
const RECURSO_NAVIDENO = /\/temporada\/navidad\/|NavidadAmbiente|NavidadHeader|TemporadaNavidad|\/navidad-[\w-]+\.css/;

async function mockExternal(page) {
  await page.route('**/rest/v1/**', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
      return;
    }
    await route.fulfill({ json: [], headers: { 'access-control-allow-origin': '*' } });
  });
  await page.route('https://wa.me/**', (route) => route.fulfill({ body: '<title>WhatsApp</title>' }));
  await page.route('https://www.googletagmanager.com/**', (route) => route.fulfill({ body: '' }));
}

const seccion = (page) => page.locator('#temporada');
const carrusel = (page) => seccion(page).getByRole('region', { name: 'Globos navideños' });
const contador = (page) => page.getByTestId('temporada-contador');
const nieve = (page) => page.getByTestId('nieve');
const gorro = (page) => page.getByRole('navigation', { name: 'Navegación principal' }).getByTestId('gorro-santa');

test.beforeEach(async ({ page }) => {
  await mockExternal(page);
});

test('?temporada=navidad shows the section, rotating showcase, WhatsApp CTA, hat and snow', async ({ page }) => {
  await page.goto('/?temporada=navidad');

  // La sección va después del hero y antes del Catálogo de colores.
  await expect(seccion(page)).toHaveCount(1);
  const orden = await page.evaluate(() => {
    const hero = document.querySelector('.lp-hero');
    const temporada = document.getElementById('temporada');
    const colores = document.getElementById('colores');
    const sigue = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    return sigue(hero, temporada) && sigue(temporada, colores);
  });
  expect(orden).toBe(true);
  await expect(seccion(page).getByRole('heading', { name: '¡Llegó la Navidad!' })).toBeAttached();

  // Gorro en el logo y nieve sin bloquear clics.
  await expect(gorro(page)).toBeVisible();
  await expect(nieve(page)).toBeAttached();
  await expect(nieve(page)).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('html')).toHaveAttribute('data-temporada', 'navidad');

  await seccion(page).scrollIntoViewIfNeeded();
  await expect(carrusel(page)).toHaveAttribute('aria-roledescription', 'carrusel');
  await expect(carrusel(page).locator('.tn-slide[data-activo="true"] img')).toBeVisible();
  // El escaparate usa srcset 480/900.
  await expect(carrusel(page).locator('.tn-slide[data-activo="true"] img')).toHaveAttribute('srcset', /-480\.webp 480w, .+\.webp 900w/);

  // Rota sola (cada 3.5 s). Sacamos el mouse para que no quede en pausa por hover.
  await page.mouse.move(0, 0);
  await expect(contador(page)).toContainText('1 / 28');
  await expect(contador(page)).toContainText('2 / 28', { timeout: 6000 });

  // Botón de pausa visible; con pausa, los controles siguen avanzando a mano.
  const pausa = carrusel(page).getByRole('button', { name: 'Pausar el carrusel' });
  await expect(pausa).toBeVisible();
  await pausa.click();
  await expect(carrusel(page).getByRole('button', { name: 'Reproducir el carrusel' })).toBeVisible();
  const antes = await contador(page).textContent();
  await carrusel(page).getByRole('button', { name: 'Globo siguiente' }).click();
  await expect(contador(page)).not.toHaveText(antes);

  // CTA de WhatsApp con el mensaje y el evento de analytics.
  const cta = seccion(page).getByRole('link', { name: 'Pregunta por los globos navideños' });
  const href = await cta.getAttribute('href');
  expect(href).toMatch(/^https:\/\/wa\.me\/\d{10,15}\?text=/);
  expect(new URL(href).searchParams.get('text')).toBe(MENSAJE);
  await cta.click();
  await expect.poll(() => page.evaluate(() => (window.dataLayer ?? [])
    .map((args) => Array.from(args))
    .filter(([tipo, nombre]) => tipo === 'event' && nombre === 'temporada_whatsapp_click').length)).toBe(1);
});

test('showcase controls work with the keyboard', async ({ page }) => {
  await page.goto('/?temporada=navidad');
  const siguiente = carrusel(page).getByRole('button', { name: 'Globo siguiente' });
  await siguiente.focus();
  // Con el foco dentro, la rotación automática se detiene: el contador solo cambia por el teclado.
  const inicial = await contador(page).textContent();
  await page.keyboard.press('Enter');
  await expect(contador(page)).not.toHaveText(inicial);
  const tras = await contador(page).textContent();
  await page.keyboard.press('ArrowLeft');
  await expect(contador(page)).toHaveText(inicial);
  expect(tras).not.toBe(inicial);
});

test('?temporada=off shows nothing Christmas-related and downloads no Christmas assets', async ({ page }) => {
  const navidenos = [];
  page.on('request', (request) => {
    if (RECURSO_NAVIDENO.test(request.url())) navidenos.push(request.url());
  });
  await page.goto('/?temporada=off');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');

  await expect(seccion(page)).toHaveCount(0);
  await expect(page.getByTestId('gorro-santa')).toHaveCount(0);
  await expect(page.getByTestId('guirnalda')).toHaveCount(0);
  await expect(nieve(page)).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-temporada', /.+/);
  expect(navidenos).toEqual([]);
});

test('the season follows a fixed date: on in December, off in July', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 6, 15, 12));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(seccion(page)).toHaveCount(0);
  await expect(page.getByTestId('gorro-santa')).toHaveCount(0);

  await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
  await page.goto('/');
  await expect(seccion(page)).toHaveCount(1);
  await expect(gorro(page)).toBeVisible();
});

test('the forced season persists while navigating and snow covers other public pages', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 6, 15, 12));
  await page.goto('/sucursales?temporada=navidad');
  await expect(nieve(page)).toBeAttached();
  // Misma pestaña, sin el parámetro: el valor forzado sigue en sessionStorage.
  await page.goto('/blog');
  await expect(gorro(page)).toBeVisible();
  await expect(nieve(page)).toBeAttached();
});

test.describe('reduced motion', () => {
  // test.use({ reducedMotion }) no llega a matchMedia en esta versión; se emula por página.
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('no snow, no auto-rotation, manual controls still work', async ({ page }) => {
    await page.goto('/?temporada=navidad');
    await expect(seccion(page)).toHaveCount(1);
    await expect(gorro(page)).toBeVisible();
    await expect(nieve(page)).toHaveCount(0);
    await expect(gorro(page)).toHaveCSS('animation-name', 'none');

    await seccion(page).scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    await expect(carrusel(page).getByRole('button', { name: 'Reproducir el carrusel' })).toBeVisible();
    await expect(contador(page)).toContainText('1 / 28');
    await page.waitForTimeout(4500);
    await expect(contador(page)).toContainText('1 / 28');

    await carrusel(page).getByRole('button', { name: 'Globo siguiente' }).click();
    await expect(contador(page)).toContainText('2 / 28');
  });
});

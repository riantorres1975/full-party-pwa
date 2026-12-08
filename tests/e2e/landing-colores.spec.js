import { expect, test } from '@playwright/test';

// Sección "Catálogo de colores" de la landing (#colores, TAREA-010).
// Sin tráfico real: Supabase responde vacío, y wa.me / Google Maps se interceptan.

const ENCABEZADO = 'Hola, me interesan estos colores de globos Glomex:';
// Desde TAREA-021 cada línea lleva medida y cantidad; sin cantidad: "por definir".

async function mockExternal(page) {
  await page.route('**/rest/v1/**', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
      return;
    }
    await route.fulfill({ json: [], headers: { 'access-control-allow-origin': '*' } });
  });
  await page.route('https://wa.me/**', (route) => route.fulfill({ body: '<title>WhatsApp</title>' }));
  await page.route('https://www.google.com/maps/**', (route) => route.fulfill({ body: '<title>Mapa</title>' }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
}

const seccion = (page) => page.locator('#colores');
// Las pestañas muestran el conteo de la gama ("Chrome · 33", TAREA-013).
const pestana = (page, nombre) => seccion(page).getByRole('tab', { name: new RegExp(`^${nombre} · \\d+$`) });
// Desde TAREA-034 el buscador va en la barra de gamas (fija en celular), fuera del tabpanel.
const buscadorColores = (page) => seccion(page).locator('.cg-toolbar').getByRole('searchbox');
// Desde TAREA-035 las cuadrículas de gamas ya visitadas siguen montadas pero ocultas:
// las comprobaciones de tarjetas miran solo la cuadrícula visible.
const gamaEnUrl = (page) => new URL(page.url()).searchParams.get('gama');
const barraLista = (page) => page.getByRole('region', { name: 'Tu lista de colores' });
// Botón tipo carrito de la barra (TAREA-014): "N colores elegidos · Ver mi lista".
const botonCarrito = (page) => barraLista(page).getByRole('button', { name: /Ver mi lista/ });
const panelLista = (page) => page.getByRole('dialog', { name: /^Mi lista de colores \(\d+\)$/ });

test.beforeEach(async ({ page }) => {
  await mockExternal(page);
});

test('deep link ?gama=chrome#colores opens the Chrome gama and scrolls to the section', async ({ page }) => {
  await page.goto('/?gama=chrome#colores');

  await expect(pestana(page, 'Chrome')).toHaveAttribute('aria-selected', 'true');
  await expect(pestana(page, 'Estándar')).toHaveAttribute('aria-selected', 'false');
  await expect(seccion(page).getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'colores-tab-chrome');
  await expect(seccion(page).getByRole('heading', { name: 'Catálogo de colores' })).toBeInViewport();
  await expect(seccion(page).getByText('CH-02', { exact: true })).toBeVisible();
  await expect(pestana(page, 'Chrome')).toHaveText('Chrome · 33');
});

test('switches gamas with click and arrow keys and keeps ?gama= in sync', async ({ page }) => {
  await page.goto('/#colores');
  await expect(pestana(page, 'Estándar')).toHaveAttribute('aria-selected', 'true');

  await pestana(page, 'Retro').click();
  await expect(pestana(page, 'Retro')).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => gamaEnUrl(page)).toBe('retro');
  expect(new URL(page.url()).hash).toBe('#colores');

  await page.keyboard.press('ArrowRight');
  await expect(pestana(page, 'Chrome')).toHaveAttribute('aria-selected', 'true');
  await expect(pestana(page, 'Chrome')).toBeFocused();
  await expect.poll(() => gamaEnUrl(page)).toBe('chrome');

  await page.keyboard.press('ArrowLeft');
  await expect(pestana(page, 'Retro')).toBeFocused();
  await expect.poll(() => gamaEnUrl(page)).toBe('retro');

  await page.keyboard.press('End');
  await expect(pestana(page, 'Hazy')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(pestana(page, 'Estándar')).toBeFocused();
  await expect(pestana(page, 'Estándar')).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => gamaEnUrl(page)).toBe('estandar');
  await page.keyboard.press('ArrowLeft');
  await expect(pestana(page, 'Hazy')).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => gamaEnUrl(page)).toBe('hazy');
});

test('searches colors by name ignoring accents and shows the empty message', async ({ page }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  const buscador = buscadorColores(page);

  await buscador.fill('bebe');
  const nombres = panel.locator('.cg-grid:not([hidden]) .cg-card__name');
  // Desde TAREA-030 busca en todas las gamas: primero Estándar (en su orden), luego las demás.
  const etiquetas = panel.locator('.cg-grid:not([hidden]) .cg-card .cg-code');
  await expect(nombres.nth(0)).toHaveText('Rosa bebé');
  await expect(nombres.nth(1)).toHaveText('Azul bebé');
  await expect(etiquetas.nth(0)).toHaveText('Estándar · ES-04');
  await expect(etiquetas.nth(1)).toHaveText('Estándar · ES-10');
  await expect(etiquetas.filter({ hasText: 'Chrome · CH-11' })).toHaveCount(1);
  for (const nombre of await nombres.allTextContents()) expect(nombre.toLowerCase()).toContain('bebé');

  await buscador.fill('es-13');
  await expect(nombres).toHaveText(['Verde']);
  await expect(etiquetas).toHaveText(['Estándar · ES-13']);

  await buscador.fill('zzzz');
  await expect(nombres).toHaveCount(0);
  await expect(panel.getByText('No encontramos “zzzz” en ninguna gama.', { exact: false })).toBeVisible();
});

test('builds the WhatsApp message grouped by gama in catalog order, keeping pick order inside each gama', async ({ page }) => {
  await page.goto('/?gama=chrome#colores');
  const panel = seccion(page).getByRole('tabpanel');

  const azulAgua = panel.getByRole('button', { name: 'Elegir Azul agua (CH-02)' });
  await azulAgua.click();
  await expect(azulAgua).toHaveAttribute('aria-pressed', 'true');

  await pestana(page, 'Estándar').click();
  const rojo = panel.getByRole('button', { name: 'Elegir Rojo (ES-02)' });
  await rojo.click();
  await expect(rojo).toHaveAttribute('aria-pressed', 'true');
  await panel.getByRole('button', { name: 'Elegir Amarillo (ES-01)' }).click();

  await pestana(page, 'Chrome').click();
  await panel.getByRole('button', { name: 'Elegir Arena (CH-01)' }).click();

  const barra = barraLista(page);
  await expect(barra).toBeVisible();
  await expect(barra.getByText('4 colores elegidos')).toBeVisible();

  const mensajeEsperado = [
    ENCABEZADO,
    '• Estándar · Rojo (ES-02) — 12" × cantidad por definir',
    '• Estándar · Amarillo (ES-01) — 12" × cantidad por definir',
    '• Chrome · Azul agua (CH-02) — 12" × cantidad por definir',
    '• Chrome · Arena (CH-01) — 12" × cantidad por definir',
  ].join('\n');

  const enviar = barra.getByRole('link', { name: 'Enviar mis colores por WhatsApp' });
  await expect(enviar).toHaveAttribute('target', '_blank');
  const href = new URL(await enviar.getAttribute('href'));
  expect(href.hostname).toBe('wa.me');
  expect(href.pathname).toBe('/521234567890');
  expect(href.searchParams.get('text')).toBe(mensajeEsperado);

  // El panel muestra el mismo orden, con un subtítulo por gama.
  await botonCarrito(page).click();
  const lista = panelLista(page);
  await expect(lista).toHaveAccessibleName('Mi lista de colores (4)');
  await expect(lista.getByRole('heading', { level: 3 })).toHaveText(['Estándar · 2', 'Chrome · 2']);
  await expect(lista.locator('.cg-row__name')).toHaveText(['Rojo', 'Amarillo', 'Azul agua', 'Arena']);
  await expect(lista.locator('.cg-row__meta')).toHaveText([
    'Gama Estándar · ES-02', 'Gama Estándar · ES-01', 'Gama Chrome · CH-02', 'Gama Chrome · CH-01',
  ]);
  const enviarPanel = lista.getByRole('link', { name: 'Enviar mis colores por WhatsApp' });
  await expect(enviarPanel).toHaveAttribute('target', '_blank');
  expect(new URL(await enviarPanel.getAttribute('href')).searchParams.get('text')).toBe(mensajeEsperado);
  expect(page.context().pages()).toHaveLength(1);
});

test('opens the color dialog from the photo, adds the color and closes with Escape', async ({ page }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  const foto = panel.getByRole('button', { name: 'Ver en grande: Globo Glomex Rojo, gama Estándar' });
  await foto.click();

  const dialogo = page.getByRole('dialog', { name: 'Rojo' });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'Cerrar' })).toBeFocused();
  await expect(dialogo.getByText('ES-02', { exact: true })).toBeVisible();

  const agregar = dialogo.getByRole('button', { name: 'Agregar a mi lista' });
  await agregar.click();
  await expect(dialogo.getByRole('button', { name: 'Quitar de mi lista' })).toHaveAttribute('aria-pressed', 'true');
  await expect(dialogo.getByText('Está en tu lista')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(foto).toBeFocused();
  await expect(panel.getByRole('button', { name: 'Elegir Rojo (ES-02)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(barraLista(page).getByText('1 color elegido')).toBeVisible();
});

test('"Quitar todos" clears the list, closes the panel and hides the bar', async ({ page }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  await panel.getByRole('button', { name: 'Elegir Rojo (ES-02)' }).click();
  await panel.getByRole('button', { name: 'Elegir Azul (ES-09)' }).click();

  const barra = barraLista(page);
  await botonCarrito(page).click();
  const lista = panelLista(page);
  await expect(lista.getByRole('listitem').filter({ hasText: 'Gama Estándar · ES-02' })).toBeVisible();
  await expect(lista.getByRole('listitem').filter({ hasText: 'Gama Estándar · ES-09' })).toBeVisible();

  await lista.getByRole('button', { name: 'Quitar todos' }).click();
  await expect(lista).toBeHidden();
  await expect(barra).toBeHidden();
  await expect(panel.getByRole('button', { name: 'Elegir Rojo (ES-02)' })).toHaveAttribute('aria-pressed', 'false');
  await expect(pestana(page, 'Estándar')).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
});

test('the "Colores" menu link reaches #colores', async ({ page, isMobile }) => {
  await page.goto('/como-funciona');
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  if (isMobile) {
    await nav.getByRole('button', { name: 'Abrir menú' }).click();
    const menu = page.locator('#public-site-mobile-menu');
    await expect(menu).toBeVisible();
    await menu.getByRole('link', { name: 'Colores', exact: true }).click();
    await expect(menu).toBeHidden();
  } else {
    await nav.getByRole('link', { name: 'Colores', exact: true }).click();
  }

  await expect(page).toHaveURL(/\/#colores$/);
  await expect(seccion(page).getByRole('heading', { name: 'Catálogo de colores' })).toBeInViewport();
});

test('the LatexFeature button on /destacados reaches #colores', async ({ page }) => {
  await page.goto('/destacados');
  await page.getByRole('link', { name: 'Ver catálogo de colores' }).click();

  await expect(page).toHaveURL(/\/#colores$/);
  await expect(seccion(page).getByRole('heading', { name: 'Catálogo de colores' })).toBeInViewport();
});

test('every photo of a gama loads without broken images', async ({ page }) => {
  const fallidas = [];
  page.on('response', (response) => {
    if (response.url().includes('/colores/glomex/') && !response.ok()) fallidas.push(response.url());
  });
  await page.goto('/?gama=trendy#colores');
  const fotos = seccion(page).getByRole('tabpanel').locator('.cg-grid:not([hidden]) .cg-card__photo img');
  await expect(fotos.first()).toBeVisible();

  const total = await fotos.count();
  expect(total).toBeGreaterThan(0);
  for (let index = 0; index < total; index += 1) {
    const foto = fotos.nth(index);
    await foto.scrollIntoViewIfNeeded();
    await expect.poll(() => foto.evaluate((img) => img.complete && img.naturalWidth), {
      message: `foto ${index} (${await foto.getAttribute('src')})`,
    }).toBeGreaterThan(0);
  }
  expect(fallidas).toEqual([]);
});

test('the color dialog navigates with Anterior/Siguiente and arrow keys within the visible gama', async ({ page }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  await panel.getByRole('button', { name: 'Ver en grande: Globo Glomex Amarillo, gama Estándar' }).click();

  const dialogo = page.getByRole('dialog');
  await expect(dialogo).toHaveAccessibleName('Amarillo');
  await expect(dialogo.getByText('1 de 17')).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'Anterior', exact: true })).toBeDisabled();

  const siguiente = dialogo.getByRole('button', { name: 'Siguiente: Rojo' });
  await expect(siguiente).toBeEnabled();
  await siguiente.click();
  await expect(dialogo).toHaveAccessibleName('Rojo');
  await expect(dialogo.getByText('2 de 17')).toBeVisible();
  await expect(dialogo.getByText('ES-02', { exact: true })).toBeVisible();

  await page.keyboard.press('ArrowRight');
  await expect(dialogo).toHaveAccessibleName('Naranja');
  await expect(dialogo.getByText('3 de 17')).toBeVisible();

  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(dialogo).toHaveAccessibleName('Amarillo');
  await page.keyboard.press('ArrowLeft');
  await expect(dialogo).toHaveAccessibleName('Amarillo');
  await expect(dialogo.getByText('1 de 17')).toBeVisible();

  await dialogo.getByRole('button', { name: 'Siguiente: Rojo' }).click();
  await dialogo.getByRole('button', { name: 'Anterior: Amarillo' }).click();
  await expect(dialogo).toHaveAccessibleName('Amarillo');

  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();

  // Con búsqueda, la navegación recorre solo los colores visibles.
  await buscadorColores(page).fill('bebe');
  await panel.getByRole('button', { name: 'Ver en grande: Globo Glomex Azul bebé, gama Estándar' }).click();
  await expect(dialogo.getByText('2 de 2')).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'Siguiente', exact: true })).toBeDisabled();
  await dialogo.getByRole('button', { name: 'Anterior: Rosa bebé' }).click();
  await expect(dialogo).toHaveAccessibleName('Rosa bebé');
  await expect(dialogo.getByText('1 de 2')).toBeVisible();
});

// Antes (TAREA-013) la búsqueda sin resultados en la gama activa sugería "Encontrado en: …".
// Desde TAREA-030 los colores de las otras gamas salen directo, con su gama.
test('a search finds colors that are not in the active gama and keeps the search', async ({ page }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  const buscador = buscadorColores(page);

  await buscador.fill('durazno');
  // Durazno no existe en Estándar: aparecen el de Retro y el de Chrome, en orden de catálogo.
  await expect(panel.locator('.cg-grid:not([hidden]) .cg-card__name')).toHaveText(['Durazno', 'Durazno']);
  await expect(panel.locator('.cg-grid:not([hidden]) .cg-card .cg-code')).toHaveText([/^Retro · RE-\d+$/, /^Chrome · CH-\d+$/]);
  await expect(panel.getByText('Resultados en todas las gamas (2)')).toBeVisible();
  // La pestaña activa no cambia ni filtra, y la búsqueda se conserva.
  await expect(pestana(page, 'Estándar')).toHaveAttribute('aria-selected', 'true');
  await expect(buscador).toHaveValue('durazno');
  await panel.getByRole('button', { name: /^Elegir Durazno \(CH-/ }).click();
  await expect(buscador).toHaveValue('durazno');
  await expect(barraLista(page).getByText('1 color elegido')).toBeVisible();

  // Sin coincidencias en ninguna gama hay un mensaje y ninguna tarjeta.
  await buscador.fill('zzzz');
  await expect(panel.locator('.cg-grid:not([hidden]) .cg-card')).toHaveCount(0);
  await expect(panel.getByText('No encontramos “zzzz” en ninguna gama.', { exact: false })).toBeVisible();

  // Tocar una pestaña borra la búsqueda y muestra esa gama.
  await pestana(page, 'Chrome').click();
  await expect(buscador).toHaveValue('');
  await expect(pestana(page, 'Chrome')).toHaveAttribute('aria-selected', 'true');
  await expect(panel.locator('.cg-grid:not([hidden]) .cg-card')).toHaveCount(33);
});

test('the cart button shows stacked thumbnails with +N and the panel rows show their photo', async ({ page }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  for (const nombre of ['Amarillo (ES-01)', 'Rojo (ES-02)', 'Naranja (ES-03)', 'Rosa bebé (ES-04)', 'Rosa pink (ES-05)']) {
    await panel.getByRole('button', { name: `Elegir ${nombre}` }).click();
  }

  const carrito = botonCarrito(page);
  await expect(carrito).toHaveAccessibleName('5 colores elegidos Ver mi lista');
  const miniaturas = carrito.locator('.cg-cart__thumb');
  await expect(miniaturas).toHaveCount(3);
  await expect(carrito.locator('.cg-cart__more')).toHaveText('+2');
  // La más reciente va primero (encima de la pila).
  await expect(miniaturas.first()).toHaveAttribute('src', '/colores/glomex/estandar/rosa-pink-320.webp');
  for (let index = 0; index < 3; index += 1) {
    await expect.poll(() => miniaturas.nth(index).evaluate((img) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  }
  const alto = await carrito.evaluate((el) => el.getBoundingClientRect().height);
  expect(alto).toBeGreaterThanOrEqual(44);

  await carrito.click();
  const lista = panelLista(page);
  const fotos = lista.locator('.cg-row__img');
  await expect(fotos).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) {
    const foto = fotos.nth(index);
    await foto.scrollIntoViewIfNeeded();
    await expect.poll(() => foto.evaluate((img) => img.complete && img.naturalWidth), {
      message: `miniatura ${index} (${await foto.getAttribute('src')})`,
    }).toBeGreaterThan(0);
    const caja = await foto.boundingBox();
    expect(Math.round(caja.width)).toBe(64);
  }
});

test('the list panel closes with Escape, the close button and the backdrop, returning focus to the cart button', async ({ page, isMobile }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  await panel.getByRole('button', { name: 'Elegir Rojo (ES-02)' }).click();

  const carrito = botonCarrito(page);
  const lista = panelLista(page);
  await expect(carrito).toHaveAttribute('aria-expanded', 'false');

  await carrito.click();
  await expect(lista).toBeVisible();
  await expect(lista).toHaveAttribute('aria-modal', 'true');
  await expect(carrito).toHaveAttribute('aria-expanded', 'true');
  await expect(lista.getByRole('button', { name: 'Cerrar mi lista' })).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');

  // Trampa de foco: Shift+Tab desde el primer control va al último.
  await page.keyboard.press('Shift+Tab');
  await expect(lista.getByRole('link', { name: 'Enviar mis colores por WhatsApp' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(lista).toBeHidden();
  await expect(carrito).toBeFocused();
  await expect(carrito).toHaveAttribute('aria-expanded', 'false');
  await expect(barraLista(page)).toBeVisible();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('');

  await carrito.click();
  await lista.getByRole('button', { name: 'Cerrar mi lista' }).click();
  await expect(lista).toBeHidden();
  await expect(carrito).toBeFocused();

  await carrito.click();
  await expect(lista).toBeVisible();
  // Toca el fondo oscurecido fuera del panel (arriba en móvil, a la izquierda en escritorio).
  await page.locator('.cg-sheet-backdrop').click({ position: isMobile ? { x: 200, y: 20 } : { x: 20, y: 400 } });
  await expect(lista).toBeHidden();
  await expect(carrito).toBeFocused();
});

test('removes one row from the panel and closes it when the last color is removed', async ({ page }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  await panel.getByRole('button', { name: 'Elegir Rojo (ES-02)' }).click();
  await panel.getByRole('button', { name: 'Elegir Azul (ES-09)' }).click();

  await botonCarrito(page).click();
  const lista = panelLista(page);
  await expect(lista).toHaveAccessibleName('Mi lista de colores (2)');

  await lista.getByRole('button', { name: 'Quitar Estándar Rojo (ES-02)' }).click();
  await expect(lista).toHaveAccessibleName('Mi lista de colores (1)');
  await expect(lista.locator('.cg-row__name')).toHaveText(['Azul']);
  await expect(panel.getByRole('button', { name: 'Elegir Rojo (ES-02)' })).toHaveAttribute('aria-pressed', 'false');
  await expect(barraLista(page).getByText('1 color elegido')).toBeVisible();

  await lista.getByRole('button', { name: 'Quitar Estándar Azul (ES-09)' }).click();
  await expect(lista).toBeHidden();
  await expect(barraLista(page)).toBeHidden();
  await expect(pestana(page, 'Estándar')).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
});

test('a row opens the big photo dialog; Escape closes only that dialog and focus returns to the row', async ({ page }) => {
  await page.goto('/?gama=chrome#colores');
  const panel = seccion(page).getByRole('tabpanel');
  await panel.getByRole('button', { name: 'Elegir Azul agua (CH-02)' }).click();
  await panel.getByRole('button', { name: 'Elegir Arena (CH-01)' }).click();
  await pestana(page, 'Estándar').click();

  await botonCarrito(page).click();
  const lista = panelLista(page);
  const fila = lista.getByRole('button', { name: /^Ver en grande: Azul agua/ });
  await fila.click();

  const dialogo = page.getByRole('dialog', { name: 'Azul agua' });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByText('CH-02', { exact: true })).toBeVisible();
  // Navega entre los colores elegidos de esa gama, no entre la pestaña activa.
  await expect(dialogo.getByText('1 de 2')).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'Quitar de mi lista' })).toHaveAttribute('aria-pressed', 'true');

  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(lista).toBeVisible();
  await expect(fila).toBeFocused();

  // Quitar el último color desde el diálogo de foto: al cerrarlo se cierra también el panel.
  await lista.getByRole('button', { name: 'Quitar Chrome Arena (CH-01)' }).click();
  await fila.click();
  await dialogo.getByRole('button', { name: 'Quitar de mi lista' }).click();
  await expect(dialogo).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(lista).toBeHidden();
  await expect(barraLista(page)).toBeHidden();
  await expect(pestana(page, 'Estándar')).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
});

// Link de propuesta (?colores=, TAREA-018): el equipo arma la lista y el cliente la confirma.
const AVISO_PROPUESTA = /Propuesta de Full Party: revisa las fotos y, si estás de acuerdo, envíanosla por WhatsApp\. Puedes quitar o agregar colores\./;

test('a proposal link opens the list panel with the notice, colors grouped in catalog order and the Chrome tab', async ({ page }) => {
  await page.goto('/?colores=CH-33,RE-21,ES-05#colores');

  const lista = panelLista(page);
  await expect(lista).toBeVisible();
  await expect(lista).toHaveAccessibleName('Mi lista de colores (3)');
  await expect(lista.getByText(AVISO_PROPUESTA)).toBeVisible();
  await expect(lista.getByRole('heading', { level: 3 })).toHaveText(['Estándar · 1', 'Retro · 1', 'Chrome · 1']);
  await expect(lista.locator('.cg-row__meta')).toHaveText([
    'Gama Estándar · ES-05', 'Gama Retro · RE-21', 'Gama Chrome · CH-33',
  ]);
  await expect(lista.getByText(/no se encontr/)).toHaveCount(0);

  const texto = new URL(await lista.getByRole('link', { name: 'Enviar mis colores por WhatsApp' }).getAttribute('href'))
    .searchParams.get('text');
  expect(texto).toBe([
    ENCABEZADO,
    '• Estándar · Rosa pink (ES-05) — 12" × cantidad por definir',
    '• Retro · Marfil (RE-21) — 12" × cantidad por definir',
    '• Chrome · Dorado mate (CH-33) — 12" × cantidad por definir',
  ].join('\n'));

  // Sin ?gama=, la pestaña activa es la gama del primer color de la propuesta.
  await page.keyboard.press('Escape');
  await expect(lista).toBeHidden();
  await expect(botonCarrito(page)).toBeFocused();
  await expect(pestana(page, 'Chrome')).toHaveAttribute('aria-selected', 'true');
  await expect(seccion(page).getByRole('tabpanel').getByRole('button', { name: 'Elegir Dorado mate (CH-33)' }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect(barraLista(page).getByText('3 colores elegidos')).toBeVisible();
  // Mientras no se modifique la lista, la URL conserva la propuesta.
  expect(new URL(page.url()).searchParams.get('colores')).toBe('CH-33,RE-21,ES-05');
});

test('a proposal link accepts lowercase, spaces and repeats, and respects a valid ?gama=', async ({ page }) => {
  await page.goto('/?gama=retro&colores=%20ch-33%20,re-21,CH-33,es-05#colores');
  const lista = panelLista(page);
  await expect(lista).toHaveAccessibleName('Mi lista de colores (3)');
  await page.keyboard.press('Escape');
  await expect(pestana(page, 'Retro')).toHaveAttribute('aria-selected', 'true');
});

test('unknown proposal codes show a discreet notice and do not break the page', async ({ page }) => {
  const errores = [];
  page.on('pageerror', (error) => errores.push(error.message));

  await page.goto('/?colores=ES-05,XX-99#colores');
  const lista = panelLista(page);
  await expect(lista).toHaveAccessibleName('Mi lista de colores (1)');
  await expect(lista.getByText(AVISO_PROPUESTA)).toBeVisible();
  await expect(lista.getByText('1 código no se encontró: XX-99')).toBeVisible();

  // Si ningún código existe, no se abre nada y solo aparece el aviso.
  await page.goto('/?colores=xx-99,zz-01#colores');
  await expect(seccion(page).getByRole('status').filter({ hasText: '2 códigos no se encontraron: XX-99, ZZ-01' }))
    .toBeVisible();
  await expect(panelLista(page)).toHaveCount(0);
  await expect(barraLista(page)).toHaveCount(0);
  await expect(pestana(page, 'Estándar')).toHaveAttribute('aria-selected', 'true');
  expect(errores).toEqual([]);
});

test('modifying a proposal hides its notice and removes colores= from the URL, keeping ?gama= and #colores', async ({ page }) => {
  await page.goto('/?gama=chrome&colores=CH-33,RE-21,ES-05#colores');
  const lista = panelLista(page);
  await expect(lista.getByText(AVISO_PROPUESTA)).toBeVisible();

  await lista.getByRole('button', { name: 'Quitar Retro Marfil (RE-21)' }).click();
  await expect(lista).toHaveAccessibleName('Mi lista de colores (2)');
  await expect(lista.getByText(AVISO_PROPUESTA)).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.has('colores')).toBe(false);
  const url = new URL(page.url());
  expect(url.searchParams.get('gama')).toBe('chrome');
  expect(url.hash).toBe('#colores');

  // Recargar ya no restaura la propuesta original.
  await page.reload();
  await expect(panelLista(page)).toHaveCount(0);
  await expect(barraLista(page)).toHaveCount(0);
});

test('"Copiar link de esta lista" copies the proposal URL in list order and shows a toast', async ({ page }) => {
  await page.addInitScript(() => {
    window.__copiado = null;
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (texto) => { window.__copiado = texto; } },
      configurable: true,
    });
  });
  await page.goto('/?gama=chrome#colores');
  const panel = seccion(page).getByRole('tabpanel');
  await panel.getByRole('button', { name: 'Elegir Dorado mate (CH-33)' }).click();
  await pestana(page, 'Estándar').click();
  await panel.getByRole('button', { name: 'Elegir Rosa pink (ES-05)' }).click();

  await botonCarrito(page).click();
  const lista = panelLista(page);
  const copiar = lista.getByRole('button', { name: 'Copiar link de esta lista' });
  const box = await copiar.boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  await copiar.click();

  const origin = new URL(page.url()).origin;
  await expect.poll(() => page.evaluate(() => window.__copiado)).toBe(`${origin}/?colores=ES-05,CH-33#colores`);
  await expect(seccion(page).getByRole('status').filter({ hasText: 'Link copiado' })).toBeVisible();
  // El botón principal sigue siendo el de WhatsApp.
  await expect(lista.getByRole('link', { name: 'Enviar mis colores por WhatsApp' })).toBeVisible();
});

test('"Copiar link de esta lista" uses navigator.share when available', async ({ page }) => {
  await page.addInitScript(() => {
    window.__compartido = null;
    Object.defineProperty(navigator, 'share', {
      value: async (datos) => { window.__compartido = datos; },
      configurable: true,
    });
  });
  await page.goto('/?colores=CH-33,RE-21,ES-05#colores');
  await panelLista(page).getByRole('button', { name: 'Copiar link de esta lista' }).click();

  const origin = new URL(page.url()).origin;
  await expect.poll(() => page.evaluate(() => window.__compartido)).toEqual({
    title: 'Mi lista de colores Glomex',
    url: `${origin}/?colores=ES-05,RE-21,CH-33#colores`,
  });
});

// Medida y cantidad por color (TAREA-021).
const textoWhatsApp = async (lista) => new URL(
  await lista.getByRole('link', { name: 'Enviar mis colores por WhatsApp' }).getAttribute('href'),
).searchParams.get('text');

test('each list row has a size selector (fixed text for single-size gamas) and a quantity stepper in the message', async ({ page }) => {
  await page.goto('/?gama=hazy#colores');
  const panel = seccion(page).getByRole('tabpanel');
  await panel.getByRole('button', { name: 'Elegir Gris humo (HZ-01)' }).click();
  await pestana(page, 'Chrome').click();
  await panel.getByRole('button', { name: 'Elegir Dorado mate (CH-33)' }).click();

  await botonCarrito(page).click();
  const lista = panelLista(page);
  const medida = lista.getByRole('combobox', { name: 'Medida de Dorado mate (CH-33)' });
  await expect(medida).toHaveValue('12"');
  await expect(medida.locator('option')).toHaveText(['5"', '10"', '12"', '18"', '36"']);
  // Hazy solo tiene 12": texto fijo, sin selector.
  await expect(lista.getByRole('combobox', { name: /Gris humo/ })).toHaveCount(0);
  const filaHazy = lista.locator('.cg-row').filter({ hasText: 'HZ-01' });
  await expect(filaHazy.locator('.cg-opt__fixed')).toHaveText(/Medida\s*12"/);

  const cantidad = lista.getByRole('textbox', { name: 'Piezas de Dorado mate (CH-33)' });
  const menos = lista.getByRole('button', { name: 'Una pieza menos de Dorado mate (CH-33)' });
  const mas = lista.getByRole('button', { name: 'Una pieza más de Dorado mate (CH-33)' });
  await expect(cantidad).toHaveValue('');
  await expect(menos).toHaveAttribute('aria-disabled', 'true');
  expect(await textoWhatsApp(lista)).toBe([
    ENCABEZADO,
    '• Chrome · Dorado mate (CH-33) — 12" × cantidad por definir',
    '• Hazy · Gris humo (HZ-01) — 12" × cantidad por definir',
  ].join('\n'));

  await medida.selectOption('18"');
  await cantidad.fill('50');
  await mas.click();
  await expect(cantidad).toHaveValue('51');
  await menos.click();
  await expect(cantidad).toHaveValue('50');
  await lista.getByRole('button', { name: 'Una pieza más de Gris humo (HZ-01)' }).click();
  await expect(lista.getByRole('textbox', { name: 'Piezas de Gris humo (HZ-01)' })).toHaveValue('1');
  expect(await textoWhatsApp(lista)).toBe([
    ENCABEZADO,
    '• Chrome · Dorado mate (CH-33) — 18" × 50 pzas',
    '• Hazy · Gris humo (HZ-01) — 12" × 1 pza',
  ].join('\n'));
  // La barra usa el mismo mensaje.
  const enviarBarra = barraLista(page).getByRole('link', { name: 'Enviar mis colores por WhatsApp' });
  expect(new URL(await enviarBarra.getAttribute('href')).searchParams.get('text')).toContain('18" × 50 pzas');

  // Letras, cero y vacío: queda "por definir"; el mínimo de "−" es 1.
  await cantidad.fill('abc');
  await expect(cantidad).toHaveValue('');
  await cantidad.fill('0');
  await expect(cantidad).toHaveValue('');
  await cantidad.fill('1');
  await menos.click({ force: true });
  await expect(cantidad).toHaveValue('1');
  await expect(menos).toHaveAttribute('aria-disabled', 'true');

  // Objetivos táctiles de al menos 44px.
  for (const control of [medida, cantidad, menos, mas]) {
    const box = await control.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  for (const control of [menos, mas]) {
    const box = await control.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
  }

  // Quitar un color y volver a agregarlo olvida su medida y cantidad.
  await lista.getByRole('button', { name: 'Quitar Chrome Dorado mate (CH-33)' }).click();
  await page.keyboard.press('Escape');
  await panel.getByRole('button', { name: 'Elegir Dorado mate (CH-33)' }).click();
  await botonCarrito(page).click();
  await expect(lista.getByRole('combobox', { name: 'Medida de Dorado mate (CH-33)' })).toHaveValue('12"');
  await expect(lista.getByRole('textbox', { name: 'Piezas de Dorado mate (CH-33)' })).toHaveValue('');
});

test('the list rows fit at 390px without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?colores=CH-33:18:50,HZ-01,ES-05#colores');
  const lista = panelLista(page);
  await expect(lista).toBeVisible();
  const anchoLista = (await lista.boundingBox()).width;
  for (const fila of await lista.locator('.cg-row').all()) {
    const box = await fila.boundingBox();
    expect(box.width).toBeLessThanOrEqual(anchoLista);
  }
  expect(await lista.evaluate((el) => el.querySelector('.cg-sheet__body').scrollWidth
    <= el.querySelector('.cg-sheet__body').clientWidth)).toBe(true);
});

test('a proposal link with size and quantity loads them, keeps old links working and copies them back', async ({ page }) => {
  await page.addInitScript(() => {
    window.__copiado = null;
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (texto) => { window.__copiado = texto; } },
      configurable: true,
    });
  });
  // RE-21:7 → medida inválida, queda 12"; ES-05::abc → cantidad inválida, se ignora.
  await page.goto('/?colores=CH-33:12:50,RE-21:18,ES-05:7:abc#colores');
  const lista = panelLista(page);
  await expect(lista.getByText(AVISO_PROPUESTA)).toBeVisible();
  await expect(lista.getByRole('combobox', { name: 'Medida de Dorado mate (CH-33)' })).toHaveValue('12"');
  await expect(lista.getByRole('textbox', { name: 'Piezas de Dorado mate (CH-33)' })).toHaveValue('50');
  await expect(lista.getByRole('combobox', { name: 'Medida de Marfil (RE-21)' })).toHaveValue('18"');
  await expect(lista.getByRole('textbox', { name: 'Piezas de Marfil (RE-21)' })).toHaveValue('');
  await expect(lista.getByRole('combobox', { name: 'Medida de Rosa pink (ES-05)' })).toHaveValue('12"');
  expect(await textoWhatsApp(lista)).toBe([
    ENCABEZADO,
    '• Estándar · Rosa pink (ES-05) — 12" × cantidad por definir',
    '• Retro · Marfil (RE-21) — 18" × cantidad por definir',
    '• Chrome · Dorado mate (CH-33) — 12" × 50 pzas',
  ].join('\n'));

  await lista.getByRole('button', { name: 'Copiar link de esta lista' }).click();
  const origin = new URL(page.url()).origin;
  await expect.poll(() => page.evaluate(() => window.__copiado))
    .toBe(`${origin}/?colores=ES-05,RE-21:18,CH-33:12:50#colores`);
});

test('changing size or quantity of a proposal color counts as modifying it', async ({ page }) => {
  await page.goto('/?gama=chrome&colores=CH-33:12:50,RE-21#colores');
  const lista = panelLista(page);
  await expect(lista.getByText(AVISO_PROPUESTA)).toBeVisible();
  await lista.getByRole('button', { name: 'Una pieza más de Marfil (RE-21)' }).click();
  await expect(lista.getByText(AVISO_PROPUESTA)).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.has('colores')).toBe(false);
  expect(new URL(page.url()).searchParams.get('gama')).toBe('chrome');

  await page.goto('/?colores=CH-33:12:50,RE-21#colores');
  const otra = panelLista(page);
  await expect(otra.getByText(AVISO_PROPUESTA)).toBeVisible();
  await otra.getByRole('combobox', { name: 'Medida de Dorado mate (CH-33)' }).selectOption('18"');
  await expect(otra.getByText(AVISO_PROPUESTA)).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.has('colores')).toBe(false);
});

// Colores agotados (TAREA-022a): configuracion.colores_agotados vía REST.
async function mockAgotados(page, codigos) {
  // Se registra después de mockExternal, así que tiene prioridad. Con
  // maybeSingle en un GET, supabase-js pide un arreglo y toma el primer elemento.
  await page.route('**/rest/v1/configuracion*', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
      return;
    }
    await route.fulfill({ json: [{ valor: codigos }], headers: { 'access-control-allow-origin': '*' } });
  });
}

test('sold-out colors show the label and a disabled + button', async ({ page }) => {
  await mockAgotados(page, ['CH-33']);
  const peticion = page.waitForRequest((req) => req.url().includes('/rest/v1/configuracion'));
  await page.goto('/?gama=chrome#colores');
  const url = new URL((await peticion).url());
  expect(url.searchParams.get('clave')).toBe('eq.colores_agotados');

  const panel = seccion(page).getByRole('tabpanel');
  const agotado = panel.getByRole('button', { name: 'Dorado mate (CH-33), agotado' });
  await expect(agotado).toBeDisabled();
  const tarjeta = panel.locator('.cg-grid:not([hidden]) .cg-card').filter({ hasText: 'CH-33' });
  await expect(tarjeta.getByText('Agotado', { exact: true })).toBeVisible();
  await agotado.click({ force: true });
  await expect(barraLista(page)).toHaveCount(0);
  // Los demás colores se pueden elegir.
  await expect(panel.getByRole('button', { name: 'Elegir Arena (CH-01)' })).toBeEnabled();
  await expect(panel.locator('.cg-grid:not([hidden]) .cg-card__agotado')).toHaveCount(1);
});

test('a sold-out color from a proposal is loaded with a notice in its row and marked in the message', async ({ page }) => {
  await mockAgotados(page, ['CH-33']);
  await page.goto('/?colores=CH-33:12:50,ES-05#colores');
  const lista = panelLista(page);
  await expect(lista).toHaveAccessibleName('Mi lista de colores (2)');
  const fila = lista.locator('.cg-row').filter({ hasText: 'CH-33' });
  await expect(fila.getByText('Agotado — pregúntanos por una alternativa')).toBeVisible();
  await expect(lista.locator('.cg-row').filter({ hasText: 'ES-05' }).getByText(/Agotado/)).toHaveCount(0);
  await expect.poll(() => textoWhatsApp(lista)).toBe([
    ENCABEZADO,
    '• Estándar · Rosa pink (ES-05) — 12" × cantidad por definir',
    '• Chrome · Dorado mate (CH-33) — 12" × 50 pzas (agotado)',
  ].join('\n'));

  // Ya elegido, su tarjeta permite quitarlo.
  await page.keyboard.press('Escape');
  const panel = seccion(page).getByRole('tabpanel');
  await expect(panel.getByRole('button', { name: 'Elegir Dorado mate (CH-33)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.locator('.cg-grid:not([hidden]) .cg-card').filter({ hasText: 'CH-33' }).getByText('Agotado', { exact: true })).toBeVisible();
});

test('without readable sold-out data nothing is marked and no errors appear', async ({ page }) => {
  const errores = [];
  page.on('pageerror', (error) => errores.push(error.message));
  page.on('console', (mensaje) => { if (mensaje.type() === 'error') errores.push(mensaje.text()); });
  await page.route('https://www.googletagmanager.com/**', (route) => route.fulfill({ body: '' }));
  // mockExternal responde [] (sin fila o RLS que no deja leerla).
  await page.goto('/?gama=chrome#colores');
  const panel = seccion(page).getByRole('tabpanel');
  await expect(panel.getByRole('button', { name: 'Elegir Dorado mate (CH-33)' })).toBeEnabled();
  await page.waitForLoadState('networkidle');
  await expect(panel.locator('.cg-grid:not([hidden]) .cg-card__agotado')).toHaveCount(0);
  expect(errores).toEqual([]);
});

// Evento de GA por color enviado (TAREA-024).
test('sending the list fires one colores_color_enviado event per color', async ({ page }) => {
  // index.html define gtag() que empuja a dataLayer; gtag.js no se descarga.
  await page.route('https://www.googletagmanager.com/**', (route) => route.fulfill({ body: '' }));
  await page.goto('/?colores=CH-33:18:50,ES-05#colores');
  const lista = panelLista(page);
  await lista.getByRole('link', { name: 'Enviar mis colores por WhatsApp' }).click();
  const eventos = () => page.evaluate(() => (window.dataLayer ?? []).map((args) => Array.from(args)));
  await expect.poll(async () => (await eventos())
    .filter(([tipo, nombre]) => tipo === 'event' && nombre === 'colores_color_enviado')
    .map(([, , params]) => params)).toEqual([
    { codigo: 'ES-05', gama: 'estandar', medida: '12"' },
    { codigo: 'CH-33', gama: 'chrome', medida: '18"', cantidad: 50 },
  ]);
  const generales = (await eventos())
    .filter(([tipo, nombre]) => tipo === 'event' && nombre === 'colores_whatsapp_click');
  expect(generales).toHaveLength(1);
});

// Varias medidas del mismo color (TAREA-028).
const filaColor = (lista, codigo) => lista.locator('.cg-row').filter({ hasText: codigo });

test('"Agregar otra medida" adds lines to one color and the WhatsApp message has one line per size', async ({ page }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  await panel.getByRole('button', { name: 'Elegir Rojo (ES-02)' }).click();
  await botonCarrito(page).click();
  const lista = panelLista(page);
  const fila = filaColor(lista, 'ES-02');
  const agregar = fila.getByRole('button', { name: 'Agregar otra medida de Rojo (ES-02)' });
  // Con una sola línea no hay botón para quitarla (para eso está la basura).
  await expect(fila.getByRole('button', { name: /^Quitar \d+" de Rojo/ })).toHaveCount(0);

  await agregar.click();
  // La línea nueva toma la siguiente medida libre de la gama y recibe el foco.
  const segunda = lista.getByRole('combobox', { name: 'Medida de Rojo (ES-02), línea 2' });
  await expect(segunda).toHaveValue('5"');
  await expect(segunda).toBeFocused();
  await agregar.click();
  await expect(lista.getByRole('combobox', { name: 'Medida de Rojo (ES-02), línea 3' })).toHaveValue('10"');

  // Sigue siendo una sola fila y un solo color.
  await expect(lista.locator('.cg-row')).toHaveCount(1);
  await expect(lista).toHaveAccessibleName('Mi lista de colores (1)');
  await expect(barraLista(page).getByText('1 color elegido')).toBeVisible();
  await expect(lista.getByText('1 color · 3 medidas')).toBeVisible();

  // Las medidas usadas por otras líneas quedan deshabilitadas en cada selector.
  const primera = lista.getByRole('combobox', { name: 'Medida de Rojo (ES-02), línea 1' });
  await expect(primera.locator('option:disabled')).toHaveText(['5"', '10"']);

  await lista.getByRole('textbox', { name: 'Piezas de Rojo (ES-02), 5"' }).fill('100');
  await lista.getByRole('textbox', { name: 'Piezas de Rojo (ES-02), 12"' }).fill('50');
  const esperado = [
    ENCABEZADO,
    '• Estándar · Rojo (ES-02) — 5" × 100 pzas',
    '• Estándar · Rojo (ES-02) — 10" × cantidad por definir',
    '• Estándar · Rojo (ES-02) — 12" × 50 pzas',
  ].join('\n');
  expect(await textoWhatsApp(lista)).toBe(esperado);
  const enviarBarra = barraLista(page).getByRole('link', { name: 'Enviar mis colores por WhatsApp' });
  expect(new URL(await enviarBarra.getAttribute('href')).searchParams.get('text')).toBe(esperado);

  // Al llegar a todas las medidas de la gama, el botón desaparece.
  await agregar.click();
  await agregar.click();
  await expect(lista.getByRole('combobox', { name: /^Medida de Rojo \(ES-02\), línea/ })).toHaveCount(5);
  await expect(agregar).toHaveCount(0);

  // Objetivos táctiles de al menos 44px.
  for (const control of [
    fila.getByRole('button', { name: 'Quitar 5" de Rojo (ES-02)' }),
    fila.getByRole('button', { name: 'Una pieza más de Rojo (ES-02), 5"' }),
    primera,
  ]) {
    const box = await control.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test('single-size gamas do not offer another size', async ({ page }) => {
  await page.goto('/?colores=HZ-01#colores');
  const lista = panelLista(page);
  await expect(filaColor(lista, 'HZ-01').locator('.cg-opt__fixed')).toHaveText(/Medida\s*12"/);
  await expect(lista.getByRole('button', { name: /Agregar otra medida/ })).toHaveCount(0);
});

test('a proposal with two sizes of one color shows one row with two lines; removing a line updates the list', async ({ page }) => {
  await page.addInitScript(() => {
    window.__copiado = null;
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (texto) => { window.__copiado = texto; } },
      configurable: true,
    });
  });
  await page.goto('/?colores=ES-02:5:100,ES-02:10:50#colores');
  const lista = panelLista(page);
  await expect(lista).toHaveAccessibleName('Mi lista de colores (1)');
  await expect(lista.getByText(AVISO_PROPUESTA)).toBeVisible();
  await expect(lista.locator('.cg-row')).toHaveCount(1);
  const fila = filaColor(lista, 'ES-02');
  await expect(fila.locator('.cg-row__opts')).toHaveCount(2);
  await expect(lista.getByRole('combobox', { name: 'Medida de Rojo (ES-02), línea 1' })).toHaveValue('5"');
  await expect(lista.getByRole('textbox', { name: 'Piezas de Rojo (ES-02), 5"' })).toHaveValue('100');
  await expect(lista.getByRole('combobox', { name: 'Medida de Rojo (ES-02), línea 2' })).toHaveValue('10"');
  await expect(lista.getByRole('textbox', { name: 'Piezas de Rojo (ES-02), 10"' })).toHaveValue('50');
  expect(await textoWhatsApp(lista)).toBe([
    ENCABEZADO,
    '• Estándar · Rojo (ES-02) — 5" × 100 pzas',
    '• Estándar · Rojo (ES-02) — 10" × 50 pzas',
  ].join('\n'));
  // El link copiado reproduce la propuesta.
  await lista.getByRole('button', { name: 'Copiar link de esta lista' }).click();
  const origin = new URL(page.url()).origin;
  await expect.poll(() => page.evaluate(() => window.__copiado))
    .toBe(`${origin}/?colores=ES-02:5:100,ES-02:10:50#colores`);

  // Quitar una línea cuenta como modificar la propuesta.
  await fila.getByRole('button', { name: 'Quitar 5" de Rojo (ES-02)' }).click();
  await expect(fila.locator('.cg-row__opts')).toHaveCount(1);
  await expect(lista.getByText(AVISO_PROPUESTA)).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.has('colores')).toBe(false);
  // Con una sola línea vuelven los nombres de siempre y no hay botón para quitarla.
  await expect(lista.getByRole('combobox', { name: 'Medida de Rojo (ES-02)', exact: true })).toHaveValue('10"');
  await expect(fila.getByRole('button', { name: /^Quitar 10" de Rojo/ })).toHaveCount(0);
  await expect(lista.getByRole('combobox', { name: 'Medida de Rojo (ES-02)', exact: true })).toBeFocused();
  expect(await textoWhatsApp(lista)).toBe([ENCABEZADO, '• Estándar · Rojo (ES-02) — 10" × 50 pzas'].join('\n'));
  await expect(lista).toHaveAccessibleName('Mi lista de colores (1)');
});

test('a sold-out color with several sizes marks every line and sends one GA event per line', async ({ page }) => {
  await mockAgotados(page, ['ES-02']);
  await page.route('https://www.googletagmanager.com/**', (route) => route.fulfill({ body: '' }));
  await page.goto('/?colores=ES-02:12:50,ES-02:5:100#colores');
  const lista = panelLista(page);
  await expect.poll(() => textoWhatsApp(lista)).toBe([
    ENCABEZADO,
    '• Estándar · Rojo (ES-02) — 5" × 100 pzas (agotado)',
    '• Estándar · Rojo (ES-02) — 12" × 50 pzas (agotado)',
  ].join('\n'));
  await lista.getByRole('link', { name: 'Enviar mis colores por WhatsApp' }).click();
  const eventos = () => page.evaluate(() => (window.dataLayer ?? []).map((args) => Array.from(args)));
  await expect.poll(async () => (await eventos())
    .filter(([tipo, nombre]) => tipo === 'event' && nombre === 'colores_color_enviado')
    .map(([, , params]) => params)).toEqual([
    { codigo: 'ES-02', gama: 'estandar', medida: '5"', cantidad: 100 },
    { codigo: 'ES-02', gama: 'estandar', medida: '12"', cantidad: 50 },
  ]);
});

test('the row with several sizes fits at 390px without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?colores=ES-02:5:100,ES-02:10:50,ES-02:12:50#colores');
  const lista = panelLista(page);
  await expect(lista.locator('.cg-row__opts')).toHaveCount(3);
  expect(await lista.evaluate((el) => el.querySelector('.cg-sheet__body').scrollWidth
    <= el.querySelector('.cg-sheet__body').clientWidth)).toBe(true);
  const fila = await lista.locator('.cg-row').boundingBox();
  for (const control of await lista.locator('.cg-row__opts button, .cg-row__opts select, .cg-row__opts input').all()) {
    const box = await control.boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(fila.x + fila.width);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

// Buscador en todas las gamas (TAREA-030).
test('searching "rojo" lists the reds of several gamas, each labeled with its gama', async ({ page }) => {
  await page.goto('/?gama=retro#colores');
  const panel = seccion(page).getByRole('tabpanel');
  const buscador = buscadorColores(page);
  await expect(buscador).toHaveAttribute('placeholder', 'Busca un color (rojo, CH-33)');
  await buscador.fill('ROJO');
  const etiquetas = panel.locator('.cg-grid:not([hidden]) .cg-card .cg-code');
  await expect(etiquetas.first()).toHaveText('Estándar · ES-02');
  await expect(etiquetas.filter({ hasText: 'Pastel · PA-02' })).toHaveCount(1);
  await expect(etiquetas.filter({ hasText: 'Retro · RE-16' })).toHaveCount(1);
  await expect(etiquetas.filter({ hasText: 'Chrome · CH-18' })).toHaveCount(1);
  for (const nombre of await panel.locator('.cg-grid:not([hidden]) .cg-card__name').allTextContents()) {
    expect(nombre.toLowerCase()).toContain('rojo');
  }
  const total = await panel.locator('.cg-grid:not([hidden]) .cg-card').count();
  await expect(panel.getByText(`Resultados en todas las gamas (${total})`)).toBeVisible();
  await expect(seccion(page).getByRole('status').filter({ hasText: `${total} colores encontrados en todas las gamas` }))
    .toHaveCount(1);
});

test('searching "dorado chrome" leaves only the Chrome golds; codes work with or without a dash', async ({ page }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  const buscador = buscadorColores(page);
  await buscador.fill('dorado chrome');
  const etiquetas = panel.locator('.cg-grid:not([hidden]) .cg-card .cg-code');
  await expect(etiquetas.first()).toBeVisible();
  for (const etiqueta of await etiquetas.allTextContents()) expect(etiqueta).toMatch(/^Chrome · CH-\d+$/);
  for (const nombre of await panel.locator('.cg-grid:not([hidden]) .cg-card__name').allTextContents()) expect(nombre).toMatch(/^Dorado/);
  await expect(etiquetas.filter({ hasText: 'CH-33' })).toHaveCount(1);

  await buscador.fill('ch33');
  await expect(panel.locator('.cg-grid:not([hidden]) .cg-card__name')).toHaveText(['Dorado mate']);
  await buscador.fill('rojo pastel');
  await expect(etiquetas).toHaveText(['Pastel · PA-02']);
});

test('adds three colors in a row from the search without losing the text or focus, and × clears it', async ({ page }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  const buscador = buscadorColores(page);
  await buscador.fill('rojo');
  for (const nombre of ['Rojo (ES-02)', 'Rojo pastel (PA-02)', 'Rojo (CH-18)']) {
    const boton = panel.getByRole('button', { name: `Elegir ${nombre}` });
    await boton.click();
    await expect(boton).toHaveAttribute('aria-pressed', 'true');
    await expect(boton).toBeFocused();
    await expect(buscador).toHaveValue('rojo');
  }
  await expect(barraLista(page).getByText('3 colores elegidos')).toBeVisible();

  const limpiar = seccion(page).getByRole('button', { name: 'Borrar búsqueda' });
  const box = await limpiar.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await limpiar.click();
  await expect(buscador).toHaveValue('');
  await expect(buscador).toBeFocused();
  await expect(limpiar).toHaveCount(0);
  // Vuelve a la gama activa, sin etiqueta de gama en las tarjetas.
  await expect(panel.getByText('Medidas:')).toBeVisible();
  await expect(panel.locator('.cg-grid:not([hidden]) .cg-card')).toHaveCount(17);
  await expect(panel.locator('.cg-grid:not([hidden]) .cg-card .cg-code').first()).toHaveText('ES-01');

  await botonCarrito(page).click();
  await expect(panelLista(page).locator('.cg-row__meta')).toHaveText([
    'Gama Estándar · ES-02', 'Gama Pastel · PA-02', 'Gama Chrome · CH-18',
  ]);
});

test('Enter adds the only result and announces it; sold-out or ambiguous results are not added', async ({ page }) => {
  await mockAgotados(page, ['CH-33']);
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  const buscador = buscadorColores(page);

  await buscador.fill('rojo');
  await buscador.press('Enter');
  await expect(barraLista(page)).toHaveCount(0);

  await buscador.fill('rojo pastel');
  await buscador.press('Enter');
  await expect(seccion(page).getByRole('status').filter({ hasText: 'Rojo pastel agregado' })).toHaveCount(1);
  await expect(panel.getByRole('button', { name: 'Elegir Rojo pastel (PA-02)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(buscador).toBeFocused();
  await expect(buscador).toHaveValue('rojo pastel');
  await buscador.press('Enter');
  await expect(seccion(page).getByRole('status').filter({ hasText: 'Rojo pastel ya está en tu lista' })).toHaveCount(1);
  await expect(barraLista(page).getByText('1 color elegido')).toBeVisible();

  await buscador.fill('ch-33');
  await expect(panel.getByRole('button', { name: 'Dorado mate (CH-33), agotado' })).toBeDisabled();
  await buscador.press('Enter');
  await expect(seccion(page).getByRole('status').filter({ hasText: 'Dorado mate está agotado' })).toHaveCount(1);
  await expect(barraLista(page).getByText('1 color elegido')).toBeVisible();
});

// "Compara con tu foto" (TAREA-019). La foto nunca sale del dispositivo.
const botonFoto = (page) => seccion(page).getByRole('button', { name: 'Compara con tu foto' });
const tutorialFoto = (page) => page.getByRole('dialog', { name: 'Compara tu foto con el catálogo' });
const recorteFoto = (page) => page.getByRole('dialog', { name: 'Recorta tus globos' });
const fotoFija = (page) => page.getByRole('complementary', { name: 'Tu foto para comparar' });

// PNG de prueba de 800×600 dibujado en el navegador (globos de colores sobre una pared).
async function pngDePrueba(page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f4e9dc';
    ctx.fillRect(0, 0, 800, 600);
    [['#e84a8a', 330, 240], ['#f2b632', 420, 210], ['#b48be0', 490, 280], ['#2f7de1', 380, 330]].forEach(([color, x, y]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 70, 0, Math.PI * 2);
      ctx.fill();
    });
    return canvas.toDataURL('image/png').split(',')[1];
  });
  return { name: 'decoracion.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}

// Registra las peticiones que podrían llevar la imagen (POST, PUT o PATCH).
function vigilarEnvios(page) {
  const envios = [];
  page.on('request', (request) => {
    if (['POST', 'PUT', 'PATCH'].includes(request.method())) envios.push(`${request.method()} ${request.url()}`);
  });
  return envios;
}

async function subirFoto(page, { tutorialVisto = true } = {}) {
  const imagen = await pngDePrueba(page);
  const selector = page.waitForEvent('filechooser');
  if (tutorialVisto) await botonFoto(page).click();
  else await tutorialFoto(page).getByRole('button', { name: 'Entendido, subir foto' }).click();
  await (await selector).setFiles(imagen);
  await expect(recorteFoto(page).locator('.cf-recorte__caja')).toBeVisible();
}

const eventosFoto = (page) => page.evaluate(() => (window.dataLayer ?? [])
  .map((args) => Array.from(args))
  .filter(([tipo, nombre]) => tipo === 'event' && String(nombre).startsWith('colores_foto_'))
  .map(([, nombre, params]) => [nombre, params ?? {}]));

test('"Compara con tu foto" shows the tutorial the first time only and "¿Cómo funciona?" reopens it', async ({ page }) => {
  await page.route('https://www.googletagmanager.com/**', (route) => route.fulfill({ body: '' }));
  await page.goto('/#colores');
  await botonFoto(page).click();

  const tutorial = tutorialFoto(page);
  await expect(tutorial).toBeVisible();
  await expect(tutorial.getByRole('listitem')).toHaveText([
    '1Sube la foto de tu decoración.',
    '2Recorta solo los globos que quieres, sin paredes ni fondo.',
    '3Compara con el catálogo y toca + en los colores que se parecen.',
  ]);
  await expect(tutorial).toContainText('El color puede verse distinto por la luz o la pantalla. Si tienes dudas, mándanos la foto por WhatsApp.');
  await expect(tutorial).toContainText('Tu foto no se sube a internet.');
  // Con prefers-reduced-motion (beforeEach) la animación no se muestra.
  await expect(tutorial.locator('.cf-anim')).toBeHidden();
  await expect(tutorial.getByRole('button', { name: 'Entendido, subir foto' })).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('cg-foto-tutorial-visto'))).toBe('1');

  await tutorial.getByRole('button', { name: 'Cerrar' }).click();
  await expect(tutorial).toBeHidden();
  await expect(botonFoto(page)).toBeFocused();

  // La segunda vez abre directo el selector de archivos.
  const selector = page.waitForEvent('filechooser');
  await botonFoto(page).click();
  const chooser = await selector;
  expect(await chooser.element().getAttribute('accept')).toBe('image/*');
  await expect(tutorial).toBeHidden();

  await seccion(page).getByRole('button', { name: '¿Cómo funciona?' }).click();
  await expect(tutorial).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tutorial).toBeHidden();

  expect(await eventosFoto(page)).toEqual([
    ['colores_foto_tutorial', { origen: 'primera_vez' }],
    ['colores_foto_tutorial', { origen: 'ayuda' }],
  ]);
});

test('"Usar toda la foto" pins the photo over the catalog across gamas and searches; × removes it; nothing is uploaded', async ({ page }) => {
  await page.route('https://www.googletagmanager.com/**', (route) => route.fulfill({ body: '' }));
  const envios = vigilarEnvios(page);
  await page.goto('/#colores');
  await botonFoto(page).click();
  await subirFoto(page, { tutorialVisto: false });

  const recorte = recorteFoto(page);
  await expect(recorte).toContainText('Tu foto no se sube a internet.');
  await recorte.getByRole('button', { name: 'Usar toda la foto' }).click();
  await expect(recorte).toBeHidden();

  const fija = fotoFija(page);
  await expect(fija).toBeVisible();
  const img = fija.locator('img');
  await expect(img).toHaveAttribute('src', /^blob:/);
  // Toda la foto (800×600, sin reducir porque es menor a 1600px).
  await expect.poll(() => img.evaluate((el) => `${el.naturalWidth}x${el.naturalHeight}`)).toBe('800x600');

  await pestana(page, 'Chrome').click();
  await expect(fija).toBeVisible();
  await seccion(page).getByRole('searchbox').fill('rojo');
  await expect(fija).toBeVisible();

  await fija.getByRole('button', { name: 'Quitar tu foto' }).click();
  await expect(fija).toBeHidden();
  await expect(botonFoto(page)).toBeFocused();

  expect(await eventosFoto(page)).toEqual([
    ['colores_foto_tutorial', { origen: 'primera_vez' }],
    ['colores_foto_subida', { recortada: false }],
    ['colores_foto_quitada', {}],
  ]);
  expect(envios).toEqual([]);
});

test('"Recortar" crops with pointer and keyboard and pins only the crop; no request carries the image', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cg-foto-tutorial-visto', '1'));
  await page.route('https://www.googletagmanager.com/**', (route) => route.fulfill({ body: '' }));
  const envios = vigilarEnvios(page);
  await page.goto('/#colores');
  await subirFoto(page);

  const recorte = recorteFoto(page);
  const caja = recorte.locator('.cf-recorte__caja');
  const inicial = await caja.boundingBox();

  // Arrastra la esquina inferior derecha hacia adentro.
  const esquina = await caja.locator('[data-esquina="se"]').boundingBox();
  const x = esquina.x + esquina.width / 2;
  const y = esquina.y + esquina.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 60, y - 40, { steps: 4 });
  await page.mouse.up();
  const redimensionada = await caja.boundingBox();
  expect(redimensionada.width).toBeLessThan(inicial.width - 40);
  expect(redimensionada.height).toBeLessThan(inicial.height - 25);
  expect(Math.round(redimensionada.x)).toBe(Math.round(inicial.x));

  // Arrastra el recuadro: cambia de lugar sin cambiar de tamaño.
  await page.mouse.move(redimensionada.x + 30, redimensionada.y + 30);
  await page.mouse.down();
  await page.mouse.move(redimensionada.x + 50, redimensionada.y + 40, { steps: 3 });
  await page.mouse.up();
  const movida = await caja.boundingBox();
  expect(movida.x).toBeGreaterThan(redimensionada.x + 10);
  expect(Math.round(movida.width)).toBe(Math.round(redimensionada.width));

  // Teclado: flechas mueven, Shift+flechas redimensionan.
  await caja.focus();
  await page.keyboard.press('ArrowLeft');
  const conFlecha = await caja.boundingBox();
  expect(conFlecha.x).toBeLessThan(movida.x);
  await page.keyboard.press('Shift+ArrowRight');
  expect((await caja.boundingBox()).width).toBeGreaterThan(conFlecha.width);

  await recorte.getByRole('button', { name: 'Recortar' }).click();
  await expect(recorte).toBeHidden();
  const img = fotoFija(page).locator('img');
  await expect(img).toHaveAttribute('src', /^blob:/);
  const ancho = await img.evaluate((el) => el.naturalWidth);
  expect(ancho).toBeGreaterThan(0);
  expect(ancho).toBeLessThan(640);

  expect(await eventosFoto(page)).toEqual([['colores_foto_subida', { recortada: true }]]);
  expect(envios).toEqual([]);
});

test('"Cancelar" closes the crop without pinning a photo', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cg-foto-tutorial-visto', '1'));
  await page.goto('/#colores');
  await subirFoto(page);
  await recorteFoto(page).getByRole('button', { name: 'Cancelar' }).click();
  await expect(recorteFoto(page)).toBeHidden();
  await expect(fotoFija(page)).toHaveCount(0);
});

test('on mobile the pinned photo sits above the list bar, expands, switches corners and stays under dialogs', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('cg-foto-tutorial-visto', '1'));
  await page.goto('/?colores=ES-05#colores');
  await panelLista(page).getByRole('button', { name: 'Cerrar mi lista' }).click();
  await subirFoto(page);
  await recorteFoto(page).getByRole('button', { name: 'Recortar' }).click();

  const fija = fotoFija(page);
  await expect(fija).toBeVisible();
  const caja = await fija.boundingBox();
  const barra = await barraLista(page).boundingBox();
  expect(caja.y + caja.height).toBeLessThanOrEqual(barra.y);
  expect(caja.width).toBeGreaterThanOrEqual(96);
  expect(caja.width).toBeLessThanOrEqual(120);
  expect(caja.x).toBeGreaterThan(390 / 2);

  await fija.getByRole('button', { name: 'Mover tu foto a la izquierda' }).click();
  expect((await fija.boundingBox()).x).toBeLessThan(390 / 2);

  await fija.getByRole('button', { name: 'Ampliar tu foto' }).click();
  await expect(fija.getByRole('button', { name: 'Reducir tu foto' })).toHaveAttribute('aria-expanded', 'true');
  await expect(fija.getByRole('button', { name: 'Cambiar foto' })).toBeVisible();
  expect((await fija.boundingBox()).width).toBeGreaterThan(200);

  // Encima de la nieve (z 35) y la barra (40); debajo de los diálogos (70).
  expect(Number(await fija.evaluate((el) => getComputedStyle(el).zIndex))).toBe(42);
  await fija.getByRole('button', { name: 'Reducir tu foto' }).click();

  // En el diálogo de un color se puede ver junto a tu recorte.
  await seccion(page).getByRole('button', { name: /^Ver en grande: Globo Glomex Rojo/ }).first().click();
  const dialogo = page.getByRole('dialog', { name: 'Rojo' });
  await dialogo.getByRole('button', { name: /Ver junto a mi foto/ }).click();
  await expect(dialogo.getByRole('img', { name: 'Tu foto para comparar' })).toBeVisible();
});

test('on desktop the photo is a sticky panel to the right of the grid', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.setItem('cg-foto-tutorial-visto', '1'));
  await page.goto('/#colores');
  await subirFoto(page);
  await recorteFoto(page).getByRole('button', { name: 'Usar toda la foto' }).click();

  const fija = fotoFija(page);
  await expect(fija).toBeVisible();
  expect(await fija.evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
  const panel = await fija.boundingBox();
  const grid = await seccion(page).locator('.cg-grid:not([hidden])').boundingBox();
  expect(panel.x).toBeGreaterThanOrEqual(grid.x + grid.width);
  await expect(fija.getByRole('button', { name: 'Cambiar foto' })).toBeVisible();
});

// ── Celular (TAREA-034): barra de gamas fija, cuadrícula de 3 columnas y "Siguiente gama" ──
test.describe('mobile color catalog at 390px', () => {
  test.skip(({ isMobile }) => !isMobile, 'Solo en el proyecto móvil');
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  const barraGamas = (page) => seccion(page).locator('.cg-toolbar');
  const grid = (page) => seccion(page).locator('.cg-grid:not([hidden])');
  const caja = (locator) => locator.evaluate((el) => {
    const { top, bottom, left, right, width, height } = el.getBoundingClientRect();
    return { top, bottom, left, right, width, height };
  });
  const altoHeader = (page) => page.locator('nav.lp-main-nav').evaluate((el) => el.getBoundingClientRect().height);
  // Sin #colores: el scroll al hash se reintenta a los 200 ms y desharía el
  // scroll de la prueba si la máquina va lenta.
  async function abrirSinHash(page, gama) {
    await page.goto(`/?gama=${gama}`);
    await expect(seccion(page).locator('.cg-grid:not([hidden]) .cg-card').first()).toBeAttached();
  }
  // El inicio de la cuadrícula se ve debajo de la barra fija, en la mitad de
  // arriba de la pantalla (normalmente pegado a la barra; Playwright puede
  // desplazar la página al tocar un chip a medio ver de la fila).
  async function esperarInicioDelGrid(page) {
    await expect.poll(async () => {
      const barra = await caja(barraGamas(page));
      const inicio = (await caja(grid(page))).top;
      return inicio >= barra.bottom - 1 && inicio < 844 / 2;
    }).toBe(true);
  }

  test('the gama bar stays visible under the header halfway down the Chrome grid', async ({ page }) => {
    await abrirSinHash(page, 'chrome');
    await expect(pestana(page, 'Chrome')).toHaveAttribute('aria-selected', 'true');
    // Una sola fila de pestañas con scroll horizontal.
    const tops = await seccion(page).getByRole('tab').evaluateAll((tabs) => tabs.map((t) => Math.round(t.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);

    await grid(page).evaluate((el) => {
      const { top, height } = el.getBoundingClientRect();
      window.scrollBy(0, top + height / 2 - window.innerHeight / 2);
    });
    const header = await altoHeader(page);
    await expect.poll(async () => Math.round((await caja(barraGamas(page))).top)).toBe(Math.round(header));
    const barra = await caja(barraGamas(page));
    expect(barra.bottom).toBeLessThan(844);
    await expect(barraGamas(page)).toHaveClass(/is-pegada/);
    await expect(pestana(page, 'Chrome')).toBeInViewport({ ratio: 1 });
    await expect(buscadorColores(page)).toBeInViewport({ ratio: 1 });
    // El buscador es más bajo que antes pero conserva 44px táctiles.
    const buscador = await caja(seccion(page).locator('.cg-search'));
    expect(buscador.height).toBeGreaterThanOrEqual(44);
    expect(buscador.height).toBeLessThan(48);
    // La barra va debajo del header (z 50) y de la nieve (z 35).
    expect(Number(await barraGamas(page).evaluate((el) => getComputedStyle(el).zIndex))).toBe(30);
  });

  test('tapping the Trendy chip mid-grid shows the start of the Trendy grid', async ({ page }) => {
    await abrirSinHash(page, 'chrome');
    await grid(page).evaluate((el) => {
      const { top, height } = el.getBoundingClientRect();
      window.scrollBy(0, top + height / 2 - window.innerHeight / 2);
    });
    const antes = await page.evaluate(() => window.scrollY);

    await pestana(page, 'Trendy').click();
    await expect(pestana(page, 'Trendy')).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => gamaEnUrl(page)).toBe('trendy');
    await esperarInicioDelGrid(page);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(antes);
    await expect(seccion(page).locator('.cg-grid:not([hidden]) .cg-card').first()).toContainText('TR-');
    // La pestaña activa queda completa a la vista dentro de su fila.
    const fila = await caja(seccion(page).getByRole('tablist'));
    const tab = await caja(pestana(page, 'Trendy'));
    expect(tab.left).toBeGreaterThanOrEqual(fila.left - 1);
    expect(tab.right).toBeLessThanOrEqual(fila.right + 1);
  });

  test('"Siguiente gama" at the end of the grid changes the gama and goes back up', async ({ page }) => {
    await page.goto('/?gama=chrome#colores');
    const siguiente = seccion(page).getByRole('button', { name: 'Siguiente gama: Trendy · 30' });
    await siguiente.scrollIntoViewIfNeeded();
    await expect(siguiente).toBeInViewport();
    await expect(seccion(page).getByRole('button', { name: 'Gama anterior: Retro' })).toBeVisible();
    const alto = await caja(siguiente);
    expect(alto.height).toBeGreaterThanOrEqual(44);

    await siguiente.click();
    await expect(pestana(page, 'Trendy')).toHaveAttribute('aria-selected', 'true');
    await expect(pestana(page, 'Trendy')).toBeFocused();
    await esperarInicioDelGrid(page);

    // Última gama: vuelve a la primera.
    await pestana(page, 'Hazy').click();
    const volver = seccion(page).getByRole('button', { name: 'Volver a Estándar' });
    await volver.scrollIntoViewIfNeeded();
    await volver.click();
    await expect(pestana(page, 'Estándar')).toHaveAttribute('aria-selected', 'true');
    await esperarInicioDelGrid(page);
    // En la primera gama no hay "Gama anterior"; durante una búsqueda no hay navegación.
    await expect(seccion(page).getByRole('button', { name: /^Gama anterior/ })).toHaveCount(0);
    await buscadorColores(page).fill('rojo');
    await expect(seccion(page).locator('.cg-gama-nav')).toHaveCount(0);
  });

  test('clearing the search from mid-results goes back to the start of the grid', async ({ page }) => {
    await abrirSinHash(page, 'retro');
    await grid(page).evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().bottom - window.innerHeight));
    await buscadorColores(page).fill('a');
    // Al escribir, el inicio de los resultados queda a la vista. (Chrome móvil ya
    // desplaza la página al enfocar el campo, así que no siempre queda pegado a la barra.)
    await expect.poll(async () => {
      const barra = await caja(barraGamas(page));
      const inicio = (await caja(grid(page))).top;
      return inicio >= barra.bottom - 1 && inicio < 844 * 0.75;
    }).toBe(true);
    await grid(page).evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().height / 2));
    await seccion(page).getByRole('button', { name: 'Borrar búsqueda' }).click();
    await expect(buscadorColores(page)).toHaveValue('');
    await expect(buscadorColores(page)).toBeFocused();
    await esperarInicioDelGrid(page);
  });

  test('the grid has 3 columns, compact cards and a 44px + area', async ({ page }) => {
    await page.goto('/?gama=chrome#colores');
    await expect(seccion(page).locator('.cg-grid:not([hidden]) .cg-card')).toHaveCount(33);
    const xs = await seccion(page).locator('.cg-grid:not([hidden]) .cg-card').evaluateAll((cards) => cards.slice(0, 4).map((c) => Math.round(c.getBoundingClientRect().left)));
    expect(new Set(xs.slice(0, 3)).size).toBe(3);
    expect(xs[3]).toBe(xs[0]);

    const pick = await caja(seccion(page).getByRole('button', { name: 'Elegir Arena (CH-01)' }));
    expect(pick.width).toBeGreaterThanOrEqual(44);
    expect(pick.height).toBeGreaterThanOrEqual(44);
    // Nombre de al menos 12px y en 2 líneas como máximo; código en una línea.
    const nombre = seccion(page).locator('.cg-grid:not([hidden]) .cg-card__name').first();
    const estilo = await nombre.evaluate((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), clamp: getComputedStyle(el).webkitLineClamp }));
    expect(estilo.size).toBeGreaterThanOrEqual(12);
    expect(estilo.clamp).toBe('2');
    expect(parseFloat(await seccion(page).locator('.cg-grid:not([hidden]) .cg-card .cg-code').first().evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(11);

    // Elegir un color no cambia el alto de la tarjeta ("Elegido" va sobre la foto).
    const tarjeta = seccion(page).locator('.cg-grid:not([hidden]) .cg-card').first();
    const antes = (await caja(tarjeta)).height;
    await seccion(page).getByRole('button', { name: 'Elegir Arena (CH-01)' }).click();
    await expect(tarjeta.locator('.cg-card__badge')).toBeVisible();
    expect((await caja(tarjeta)).height).toBe(antes);
    // Las fotos de 3 columnas usan la imagen de 320 px.
    expect(await tarjeta.locator('img').getAttribute('sizes')).toContain('(min-width: 360px) calc(33vw - 23px)');
  });

  for (const ancho of [320, 360, 390]) {
    test(`no horizontal page scroll at ${ancho}px`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: 800 });
      await page.goto('/?gama=chrome#colores');
      await expect(seccion(page).locator('.cg-grid:not([hidden]) .cg-card').first()).toBeVisible();
      await seccion(page).locator('.cg-gama-nav').scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
      const xs = await seccion(page).locator('.cg-grid:not([hidden]) .cg-card').evaluateAll((cards) => cards.slice(0, 3).map((c) => Math.round(c.getBoundingClientRect().left)));
      expect(new Set(xs).size).toBe(ancho < 360 ? 2 : 3);
    });
  }
});

// ── Fotos (TAREA-035): no se vuelven a pedir, precarga y fade-in ──
test.describe('color photos load once and ahead of time', () => {
  const fotosPedidas = (page, carpeta) => {
    const urls = [];
    page.on('request', (request) => {
      if (request.url().includes(`/colores/glomex/${carpeta}/`)) urls.push(request.url());
    });
    return urls;
  };
  const fotosVisibles = (page) => seccion(page).locator('.cg-grid:not([hidden]) .cg-card__photo img');

  test('going back to a visited gama reuses its mounted photos without new requests', async ({ page }) => {
    await page.goto('/#colores');
    const primera = fotosVisibles(page).first();
    await expect.poll(() => primera.evaluate((img) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    await expect(primera).toHaveClass(/is-cargada/);
    await primera.evaluate((img) => { img.dataset.marca = 'original'; });

    const estandar = fotosPedidas(page, 'estandar');
    await pestana(page, 'Chrome').click();
    await expect(fotosVisibles(page).first()).toHaveAttribute('alt', /gama Chrome$/);
    await pestana(page, 'Estándar').click();
    // Es el mismo elemento (no se desmontó) y ya está cargado y visible.
    await expect(fotosVisibles(page).first()).toHaveAttribute('data-marca', 'original');
    await expect(fotosVisibles(page).first()).toHaveClass(/is-cargada/);
    expect(estandar).toEqual([]);
  });

  test('a photo waits on a neutral background and fades in once loaded', async ({ page }) => {
    await page.goto('/#colores');
    const boton = seccion(page).locator('.cg-grid:not([hidden]) .cg-card__photo').first();
    expect(await boton.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(244, 238, 249)');
    const img = boton.locator('img');
    await expect(img).toHaveAttribute('decoding', 'async');
    await expect(img).toHaveClass(/is-cargada/);
    await expect.poll(() => img.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  });

  test('focusing a gama chip preloads its card photos before it is opened', async ({ page }) => {
    await page.goto('/#colores');
    await expect(fotosVisibles(page).first()).toHaveClass(/is-cargada/);
    const trendy = fotosPedidas(page, 'trendy');
    await pestana(page, 'Trendy').focus();
    // Se piden en lotes pequeños en momentos libres, sin abrir la gama.
    await expect.poll(() => new Set(trendy).size, { timeout: 15000 }).toBe(30);
    await expect(pestana(page, 'Trendy')).toHaveAttribute('aria-selected', 'false');
    // El mismo tamaño que elige la cuadrícula: el srcset de la tarjeta.
    for (const url of trendy) expect(url).toMatch(/\/colores\/glomex\/trendy\/[a-z0-9-]+(-320)?\.webp$/);
  });

  test('opening the big photo dialog preloads the 480 photos of the previous and next colors', async ({ page }) => {
    await page.goto('/#colores');
    const grandes = [];
    page.on('request', (request) => {
      if (/\/colores\/glomex\/estandar\/[a-z0-9-]+\.webp$/.test(request.url()) && !request.url().endsWith('-320.webp')) {
        grandes.push(new URL(request.url()).pathname);
      }
    });
    // Rosa bebé (ES-04) está entre Naranja (ES-03) y Rosa pink (ES-05).
    await seccion(page).getByRole('button', { name: 'Ver en grande: Globo Glomex Rosa bebé, gama Estándar' }).click();
    await expect(page.getByRole('dialog', { name: 'Rosa bebé' })).toBeVisible();
    await expect.poll(() => grandes.length, { timeout: 15000 }).toBeGreaterThanOrEqual(3);
    const dialogo = page.getByRole('dialog', { name: 'Rosa bebé' });
    const anterior = (await dialogo.getByRole('button', { name: /^Anterior: / }).getAttribute('aria-label')).replace('Anterior: ', '');
    const siguiente = (await dialogo.getByRole('button', { name: /^Siguiente: / }).getAttribute('aria-label')).replace('Siguiente: ', '');
    const slug = (nombre) => nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, '-');
    expect(grandes).toContain(`/colores/glomex/estandar/${slug(anterior)}.webp`);
    expect(grandes).toContain(`/colores/glomex/estandar/${slug(siguiente)}.webp`);
  });
});

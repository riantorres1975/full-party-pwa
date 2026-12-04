import { expect, test } from '@playwright/test';

// Sección "Catálogo de colores" de la landing (#colores, TAREA-010).
// Sin tráfico real: Supabase responde vacío, y wa.me / Google Maps se interceptan.

const ENCABEZADO = 'Hola, me interesan estos colores de globos Glomex:';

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
  const buscador = panel.getByRole('searchbox');

  await buscador.fill('bebe');
  const nombres = panel.locator('.cg-card__name');
  await expect(nombres).toHaveText(['Rosa bebé', 'Azul bebé']);

  await buscador.fill('es-13');
  await expect(nombres).toHaveText(['Verde']);

  await buscador.fill('zzzz');
  await expect(nombres).toHaveCount(0);
  await expect(panel.getByText('No encontramos “zzzz” en Estándar.', { exact: false })).toBeVisible();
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
    '• Estándar · Rojo (ES-02)',
    '• Estándar · Amarillo (ES-01)',
    '• Chrome · Azul agua (CH-02)',
    '• Chrome · Arena (CH-01)',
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
  const fotos = seccion(page).getByRole('tabpanel').locator('.cg-card__photo img');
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
  await panel.getByRole('searchbox').fill('bebe');
  await panel.getByRole('button', { name: 'Ver en grande: Globo Glomex Azul bebé, gama Estándar' }).click();
  await expect(dialogo.getByText('2 de 2')).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'Siguiente', exact: true })).toBeDisabled();
  await dialogo.getByRole('button', { name: 'Anterior: Rosa bebé' }).click();
  await expect(dialogo).toHaveAccessibleName('Rosa bebé');
  await expect(dialogo.getByText('1 de 2')).toBeVisible();
});

test('an empty search suggests the other gamas where the color exists and keeps the search', async ({ page }) => {
  await page.goto('/#colores');
  const panel = seccion(page).getByRole('tabpanel');
  const buscador = panel.getByRole('searchbox');

  await buscador.fill('durazno');
  await expect(panel.locator('.cg-card')).toHaveCount(0);
  await expect(panel.getByText('No encontramos “durazno” en Estándar.', { exact: false })).toBeVisible();
  await expect(panel.getByText('Encontrado en:')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Retro (1)' })).toBeVisible();
  await panel.getByRole('button', { name: 'Chrome (1)' }).click();

  await expect(pestana(page, 'Chrome')).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => gamaEnUrl(page)).toBe('chrome');
  await expect(buscador).toHaveValue('durazno');
  await expect(panel.locator('.cg-card__name')).toHaveText(['Durazno']);

  // Sin coincidencias en ninguna gama se mantiene el mensaje original, sin sugerencias.
  await buscador.fill('zzzz');
  await expect(panel.getByText('Prueba con otra gama o pregúntanos por WhatsApp.', { exact: false })).toBeVisible();
  await expect(panel.getByText('Encontrado en:')).toHaveCount(0);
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
  await expect(miniaturas.first()).toHaveAttribute('src', '/colores/glomex/estandar/rosa-pink.webp');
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
    '• Estándar · Rosa pink (ES-05)',
    '• Retro · Marfil (RE-21)',
    '• Chrome · Dorado mate (CH-33)',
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

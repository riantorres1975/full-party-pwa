# Bitácora · QA / Testing

Formato y reglas: ver [README.md](README.md).

## 2026-12-04 · [TAREA-004] LÍNEA BASE de pruebas
> **LÍNEA BASE** — las validaciones futuras se comparan contra esta entrada.

- Pedido por: Tech Lead
- Archivos: docs/agents/qa-testing.md (solo esta entrada; no se tocó código ni tests)
- Cambio: registro de la línea base de pruebas unitarias, build y E2E públicos.
- Entorno:
  - Commit: `76ac09a` (rama main; árbol con `docs/agents/LEAD.md` modificado, ajeno a QA)
  - Node v22.20.0 · npm 10.9.3 · Playwright 1.61.1 · Windows 11 (Git Bash)
  - `node_modules` ya existía: no se reinstaló (no se corrió `npm ci`).
  - Chromium de Playwright ya instalado (chromium-1234 y headless_shell-1234): no se corrió `npx playwright install`.
  - Existe un `.env` local (contenido no leído). Para los E2E se exportaron las variables placeholder de CI, que Vite prioriza sobre `.env`; otras `VITE_*` no definidas por CI pueden venir del `.env` local.
- Pruebas:
  - `npm test` (`node --test`) → **pasó**: 156 tests, 156 pasados, 0 fallidos, 0 omitidos, 0 cancelados, 0 todo (duration_ms 603; ~1.3 s en total). 34 archivos `tests/*.test.js`.
  - `npm run build` → **pasó** (exit 0, 2656 módulos, built in 10.46 s; ~15 s en total). Sin warning de chunk grande (>500 kB). Único warning: `Browserslist: caniuse-lite is 10 months old`. Chunks más grandes (sin gzip): recharts 369.03 kB, vendor 179.83 kB, supabase 171.64 kB, CatalogoPage 136.98 kB, index 119.82 kB, PublicCatalogRoute 79.90 kB. Nota: este build usó el `.env` local (igual que un build local normal).
  - `VITE_SUPABASE_URL=https://placeholder.supabase.co VITE_SUPABASE_ANON_KEY=placeholder VITE_WHATSAPP_NUMBER=521234567890 npm run test:e2e:public` (sin `CI`, así que retries=0; el webServer corre `npm run build && npm run preview -- --host 127.0.0.1` en :4173) → **pasó** (exit 0, 1.1 min): 30 tests, 29 pasados, 0 fallidos, 1 omitido.
    - desktop-chromium: 14 pasados, 0 fallidos, 1 omitido (`closes the mobile home menu with Escape and restores focus`, `test.skip(!isMobile)` intencional en public-catalog.spec.js:325).
    - mobile-chromium: 15 pasados, 0 fallidos, 0 omitidos.
  - Repetición aislada: no aplica (ningún fallo).
  - E2E admin (`admin-inventory`, `admin-orders`, `admin-product-list`, `admin-regressions`, `admin-workspace`, `quick-product` .spec.js): **no ejecutados: sin credenciales** (`E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD` no definidas). Nota: solo `admin-regressions.spec.js` lee esas variables; `quick-product.spec.js` usa mocks de red pero lee `VITE_ADMIN_EMAILS` del `.env` vía `loadEnv`. Queda pendiente decidir si los specs admin con mocks entran a la línea base.
  - Ningún comando superó 10 min ni se colgó.
- Estado: listo para revisión (LÍNEA BASE registrada)

## 2026-12-04 · [TAREA-012] Pruebas de la sección "Catálogo de colores" (#colores)
- Pedido por: Tech Lead
- Archivos (nuevos, solo `tests/` y esta bitácora; no se tocó `src/`, `public/` ni `package.json`):
  - `tests/e2e/landing-colores.spec.js`: 9 tests × 2 proyectos (desktop-chromium, mobile-chromium) = 18. Sin tráfico real: `**/rest/v1/**` responde `[]`, `https://wa.me/**` y Google Maps se interceptan con `page.route`, y el `href` de WhatsApp se lee sin hacer clic (igual que public-catalog.spec.js), verificando además que no se abre otra página.
    - Deep link `/?gama=chrome#colores`: pestaña Chrome con `aria-selected=true`, panel `colores-tab-chrome`, título de la sección en el viewport.
    - Pestañas: clic (Retro) y teclado (ArrowRight, ArrowLeft, End, ArrowRight con vuelta a Estándar, ArrowLeft con vuelta a Hazy), con foco y `?gama=` sincronizados y `#colores` conservado.
    - Buscador: "bebe" → ["Rosa bebé", "Azul bebé"]; "es-13" → ["Verde"]; "zzzz" → 0 tarjetas y el mensaje "No encontramos “zzzz” en Estándar.".
    - WhatsApp: Chrome "Azul agua" + Estándar "Rojo" → "2 colores elegidos"; el `href` es `wa.me/521234567890` y `text` decodificado es exactamente el encabezado + `• Chrome · Azul agua (CH-02)` + `• Estándar · Rojo (ES-02)`, en orden de elección.
    - Diálogo: se abre desde la foto, el foco inicial queda en "Cerrar", "Agregar a mi lista" cambia a "Quitar de mi lista" (`aria-pressed=true`), Escape lo cierra y devuelve el foco a la foto, y la barra muestra "1 color elegido".
    - "Ver lista" muestra los 2 elegidos y "Quitar todos" oculta la barra (región "Tu lista de colores").
    - Link "Colores" del menú desde `/como-funciona` (en móvil abre el menú y comprueba que se cierra) → `/#colores` con la sección en el viewport.
    - Botón "Ver catálogo de colores" de LatexFeature en `/destacados` → `/#colores` con la sección en el viewport.
    - Imágenes: en la gama Trendy recorre todas las fotos (scroll a cada una) y exige `complete && naturalWidth > 0`, sin respuestas no-OK de `/colores/glomex/`.
  - `tests/coloresGlomexData.test.js` (2 tests): 6 gamas en orden; 144 códigos únicos; slugs únicos y en kebab-case dentro de cada gama; nombre y medidas presentes; existe el `.webp` en `public/` para cada uno de los 144 colores.
- Entorno: commit `d898ad4` + árbol de trabajo con TAREA-010 sin commit. Node v22.20.0 · Playwright 1.61.1 · Windows 11 (Git Bash). Puerto 4173 libre al iniciar (sin servidor de otro agente); el webServer de Playwright levantó y cerró su propio preview.
- Pruebas (variables de CI exportadas: `VITE_SUPABASE_URL=https://placeholder.supabase.co VITE_SUPABASE_ANON_KEY=placeholder VITE_WHATSAPP_NUMBER=521234567890`):
  - `node --test tests/coloresGlomexData.test.js` → pasó: 2/2.
  - `npm test` → **pasó**: 163 tests, 163 pasados, 0 fallidos, 0 omitidos (línea base 156 + 5 de coloresMensaje.test.js [TAREA-010] + 2 nuevos).
  - `npm run build` → **pasó** (built in 7.06 s). Los chunks más grandes son iguales a la línea base (recharts 369.03 kB, vendor 179.83 kB, supabase 171.64 kB, CatalogoPage 136.98 kB, index 119.87 kB frente a 119.82 kB). Solo aparece el warning de Browserslist/caniuse-lite.
  - `npm run test:e2e:public` → **pasó**: 29 pasados, 1 omitido (el skip intencional de escritorio), 0 fallidos. Igual que la línea base.
  - `npx playwright test tests/e2e/landing-colores.spec.js --workers=1` → **pasó**: 18/18 (31.7 s).
  - Prueba de intermitencia: `npx playwright test tests/e2e/landing-colores.spec.js --repeat-each=3` (workers en paralelo) → 54/54 pasados. Tasa de fallo: 0/54.
- Comparación con la LÍNEA BASE (TAREA-004): sin regresiones. Unitarias: 156 → 163, todas pasan. Build ok. E2E públicos: 29 pasados y 1 omitido, igual que antes.
- Bugs encontrados: ninguno.
- Pendiente (fuera de mi área): `test:e2e:public` en `package.json` solo corre `public-catalog.spec.js`, así que el spec nuevo no entra en ese script ni en CI hasta que alguien lo agregue (por ejemplo `playwright test tests/e2e/public-catalog.spec.js tests/e2e/landing-colores.spec.js --workers=1`). La decisión es del Tech Lead.
- Estado: listo para revisión

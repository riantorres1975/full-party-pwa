# Bitácora · Tech Lead

Registro de tareas asignadas, decisiones y aprobaciones del dueño. Formato: ver [README.md](README.md).

## Tareas

| ID | Tarea | Agente | Estado |
|---|---|---|---|
| TAREA-001 | Actualizar CLAUDE.md y AGENTS.md | Tech Lead | integrado (d871fde) |
| TAREA-002 | Crear agentes y bitácoras | Tech Lead | integrado (commit "docs: add agent team definitions and logs") |
| TAREA-003 | Inventario SQL raíz vs `supabase/migrations/` (solo reporte) | Backend / Datos | completado: no hay fuente de verdad única del esquema |
| TAREA-004 | Línea base: `npm test` + E2E públicos | QA / Testing | completado: 156/156 unit, build ok, E2E 29 pasados + 1 omitido a propósito |
| TAREA-005 | Sumar a la línea base los E2E admin que usan respuestas simuladas | QA / Testing | integrado, pendiente de commit |
| TAREA-006 | Arreglar `api/product-preview.js` (consulta `productos`, tabla eliminada) | Backend / Datos | integrado, pendiente de commit |
| TAREA-007 | Actualizar `INSTALACION.md` (hoy instala el esquema V1) | Tech Lead | integrado, pendiente de commit |
| TAREA-008 | Fuente de verdad del esquema: baseline, reparación del historial y archivo de SQL raíz | Backend / Datos | integrado, pendiente de commit |
| TAREA-009 | Catálogo de colores: recorte de fotos y lista de colores | Tech Lead | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-010 | Catálogo de colores: sección #colores en la landing y redirección de "Explorar globos de látex" | Frontend Público | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-011 | Catálogo de colores: revisión UI/UX en móvil | UI/UX | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-012 | Catálogo de colores: pruebas contra la línea base | QA / Testing | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-013 | Catálogo de colores: ajustes de UI/UX aceptados de TAREA-011 | Frontend Público | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-014 | Catálogo de colores: lista de elegidos estilo carrito, con miniaturas | Frontend Público | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-015 | CI: reactivar el workflow de GitHub Actions y corregir las 3 vulnerabilidades altas (react-router, ws) | Seguridad + DevOps | integrado (b295be8); CI en verde |
| TAREA-016 | Encontrar el color por foto (comparar contra los 144 colores Glomex) | Tech Lead | cerrada: no factible (2/11 aciertos) |
| TAREA-017 | Vulnerabilidades en dependencias de desarrollo (22, vía lighthouse/puppeteer) | Seguridad + DevOps | integrado, pendiente de commit |
| TAREA-018 | Link de propuesta: ?colores=CÓDIGOS precarga la lista; botón para compartir la lista | Frontend Público | en producción (ecad54d) |
| TAREA-019 | "Compara tu foto": recorte + foto fija sobre el catálogo + tutorial animado, sin detector automático | Frontend Público | en producción |
| TAREA-020 | Desactivar temporalmente los enlaces públicos al catálogo PWA (/catalogo) | Frontend Público (b) | integrado, pendiente de commit |
| TAREA-021 | Medida y cantidad por color en la lista, en el mensaje de WhatsApp y en el link | Frontend Público (a) | integrado, pendiente de commit |
| TAREA-022 | Colores agotados: a) UI pública (FP-a) · b) editor en admin → tienda (FA) · c) migración RLS para clave colores_agotados (BD; aplicarla requiere aprobación) | varios | integrado, pendiente de commit |
| TAREA-023 | Vista previa en WhatsApp de los links ?colores= (solo para crawlers) | Backend/Datos | integrado, pendiente de commit |
| TAREA-024 | Colores más pedidos: un evento de GA por color enviado | Frontend Público (a) | integrado, pendiente de commit |
| TAREA-025 | Auditoría Lighthouse móvil de la landing con el catálogo de colores | Seguridad+DevOps | integrado, pendiente de commit |
| TAREA-026 | Performance móvil: preload del hero, srcset 320px de colores, CSS/logo | Frontend Público | integrado, pendiente de commit |
| TAREA-027 | Reescribir textos de /como-funciona y Sucursales al flujo catálogo de colores + WhatsApp | Frontend Público (b) | integrado, pendiente de commit |
| TAREA-028 | Varias medidas por color en Mi lista (p. ej. Rojo 5", 10" y 12"), mensaje y link | Frontend Público (a) | integrado, pendiente de commit |
| TAREA-029 | Hardening de grants: anon/authenticated en profiles, profiles_pending y EXECUTE de funciones de trigger | Backend/Datos | aplicada en vivo; falta la prueba manual del dueño (invitación y cambio de rol) |
| TAREA-030 | Buscador de colores en todas las gamas, para armar la lista rápido | Frontend Público (a) | integrado, pendiente de commit |
| TAREA-031 | Temporada navideña: sección escaparate con imágenes rotando, nieve, gorro en el logo y animaciones; activa del 15 nov al 6 ene | Frontend Público (c) | integrado, pendiente de commit |
| TAREA-032 | Revisión UI/UX de temporada navideña y buscador global | UI/UX | completada; ajustes rápidos aplicados por el Tech Lead |
| TAREA-033 | Texto del hero: "haz tu pedido en línea" → pedir por WhatsApp (depende del flag) | Frontend Público | en producción |
| TAREA-034 | Colores en celular: barra fija de gamas y buscador, grid de 3 columnas, "Siguiente gama" | Frontend Público | listo, sin subir (222 unit, E2E 157 ok) |
| TAREA-035 | Carga de imágenes: Cache-Control 30 días en /colores y /temporada (antes max-age=0), SW cache-first para esas rutas, MAX_IMAGE_CACHE 150→450, CACHE_VERSION v6 (Lead); precarga, fade-in y sin desmontar fotos (Frontend Público) | Lead + Frontend Público | listo, sin subir (222 unit, E2E 157 ok) |

## Registro

## 2026-12-04 · [TAREA-001] Actualizar CLAUDE.md y AGENTS.md
- Pedido por: dueño
- Archivos: CLAUDE.md, AGENTS.md
- Cambio: se corrigieron referencias obsoletas (App.jsx, useProductos, useCarrito, "no test runner") y se documentaron la capa de datos v2, el flujo de pedidos por RPC, los tests/CI, la PWA y el equipo de agentes.
- Pruebas: no aplica (solo documentación)
- Estado: integrado (commit d871fde)

## 2026-12-04 · [TAREA-002] Crear agentes y bitácoras
- Pedido por: dueño
- Archivos: .claude/agents/*.md, docs/agents/*.md
- Cambio: se crearon 5 agentes de proyecto con dueño de archivos, límites y protocolo de bitácora. Se reutiliza el agente global uiux-expert-reviewer; su bitácora la indica el Tech Lead en cada encargo.
- Pruebas: no aplica
- Estado: integrado (aprobado por el dueño)

### Decisiones
- 2026-12-04: el dueño aprobó un equipo de 6 agentes y que las bitácoras vivan dentro del repo (decisión delegada al Tech Lead).
- 2026-12-04: el dueño aprobó lanzar TAREA-003 y TAREA-004.

## 2026-12-04 · [TAREA-004] Línea base de pruebas (revisión del Tech Lead)
- Pedido por: dueño
- Archivos: docs/agents/qa-testing.md
- Cambio: QA registró la línea base en el commit 76ac09a.
- Pruebas: `npm test` 156/156; `npm run build` ok; `npm run test:e2e:public` 29 pasados, 0 fallidos, 1 omitido a propósito (solo móvil). E2E admin no ejecutados.
- Estado: aceptado. Observación: el `.env` local puede aportar variables VITE_* que CI no tiene, así que el entorno no es idéntico al de CI.
- Pendiente: posible TAREA-005 para sumar a la línea base los specs admin que funcionan con respuestas simuladas (quick-product y quizá otros 4). Se evaluará al cerrar TAREA-003.

## 2026-12-04 · [TAREA-003] Inventario SQL (revisión del Tech Lead)
- Pedido por: dueño
- Archivos: docs/agents/backend-datos.md
- Cambio: Backend clasificó los 25 SQL de la raíz. El esquema real se reparte entre los SQL de la raíz, objetos creados desde el Dashboard y migrations/. migrations/ no se puede aplicar sola.
- Verificado por el Tech Lead: `api/product-preview.js:164` consulta `/rest/v1/productos`, que `007` eliminó. `generar_folio()`, `set_updated_at()` y `check_order_rate_limit()` se alteran en migrations/ pero ningún SQL las crea. `INSTALACION.md` sigue indicando `supabase_setup.sql`.
- Corrección: el reporte dice que CLAUDE.md/AGENTS.md apuntan a `supabase_setup.sql`; es falso desde d871fde.
- Estado: aceptado. Derivó las TAREA-005 a 008.
- 2026-12-04: el dueño aprobó la sección "Catálogo de colores" en la landing (#colores): 6 gamas (Estándar, Pastel, Retro, Chrome, Hazy, Trendy), botón para enviar los colores por WhatsApp, códigos cortos por color, uso de fotos Glomex (Full Party es distribuidor oficial en Uruapan) y redirigir "Explorar globos de látex" a #colores, porque /catalogo aún no está en uso. TAREA-008 queda en pausa.

## 2026-12-04 · [TAREA-009] Catálogo de colores: fotos y datos
- Pedido por: dueño
- Archivos: public/colores/glomex/<gama>/*.webp (144 imágenes, 1.4 MB), src/data/coloresGlomex.js, scripts/crop-glomex-colors.py
- Cambio: recorte automático de cada color a partir de las páginas del catálogo Glomex 2025 (`Desktop/fullparty-etiquetas/Catalogo Glomex Globo`). Cuadrícula de 2×4; se toma el bloque conectado más grande (la pirámide) y se pega sobre fondo blanco. 5 recortes llevan parches manuales (PATCHES en el script). Códigos ES/PA/RE/CH/TR/HZ-NN en orden del catálogo.
- Conteo: Estándar 17, Pastel 12, Retro 31, Chrome 33, Trendy 30, Hazy 21 = 144.
- Pruebas: verificación por script (144 códigos únicos, ninguna imagen faltante) y revisión visual de las 144 en hojas de contacto.
- Observación: según la foto, algunos nombres del catálogo no parecen corresponder (Chrome Durazno se ve magenta, Chrome Fucsia rosa-café, Trendy Uva cristal rojo). Se conservan los nombres oficiales; el dueño debe confirmarlos.
- Estado: listo; falta que el dueño valide los nombres
- 2026-12-04: el dueño decidió dejar el enlace "Catálogo" del menú apuntando a /catalogo.

## 2026-12-04 · [TAREA-011] Revisión UI/UX (decisiones del Tech Lead)
- Pedido por: Tech Lead
- Archivos: docs/agents/uiux.md
- Aceptados para TAREA-013: (1) navegación anterior/siguiente en el diálogo, con botones y ←/→; se omite el swipe porque los botones bastan. (2) Conteo de colores en cada pestaña; si una búsqueda no encuentra nada en la gama activa, mostrar en qué otras gamas hay coincidencias; placeholder con un ejemplo real. (3) 2 columnas en móvil por debajo de 480px. (5) Subtítulo "Toca el + de cada color que necesites y mándanos tu lista por WhatsApp." (texto decidido por el Tech Lead; no afecta al negocio). (6) Lista abierta con máximo 28vh y cierre con Escape. (7) Toast por encima de la barra. (8) Botón "Compartir esta gama". (10) Reservar alto para el distintivo "Elegido". (13) Imagen con object-fit contain y padding.
- Resuelto por el Tech Lead: (4) calidad de imagen. La fuente solo tiene unos 365 px por globo, así que exportar a 720 px no aporta. Se re-exportó con WebP calidad 90 (1.4 → 2.3 MB en total, unos 16 KB por foto).
- Descartados o para después: (9) pestañas en una fila; (11) animación del diálogo; (12) se mantiene el subrayado de la pestaña activa porque es la señal que no depende del color.
- Aclaración: la advertencia sobre LatexFeature no aplica; el dueño aprobó la redirección.
- Nota: las capturas en test-results/ se borraron cuando QA corrió Playwright (la carpeta se limpia en cada corrida).
- Estado: aceptado
- 2026-12-04: el dueño confirmó que los 144 nombres son correctos, incluidos CH-26 Durazno, CH-27 Fucsia y TR-17 Uva cristal. Se dejan como en el catálogo Glomex.
- 2026-12-04: el Tech Lead agregó tests/e2e/landing-colores.spec.js al script test:e2e:public, para que CI lo corra.

## 2026-12-04 · [TAREA-013] Ajustes UI/UX (revisión del Tech Lead)
- Pedido por: Tech Lead
- Archivos: ColoresGlomex.jsx/.css, src/utils/coloresMensaje.js, tests/coloresMensaje.test.js, tests/e2e/landing-colores.spec.js
- Pruebas (verificadas por el Tech Lead): `npm test` 164/164; build ok (LandingPage 61.29 kB); según el agente, E2E públicos 53 pasados y 1 omitido. Capturas revisadas en 390px (cuadrícula de 2 columnas, diálogo con "16 de 33").
- Decisión: se acepta la franja de unos 30px reservada para el distintivo "Elegido".
- Estado: aceptado. Pendiente: revisión del dueño en local antes del commit.
- 2026-12-04: el dueño revisó en local y pidió que la lista de colores elegidos muestre la foto de cada color y se vea como un carrito, menos tosca (TAREA-014).

## 2026-12-04 · [TAREA-014] Lista estilo carrito (revisión del Tech Lead)
- Pedido por: dueño
- Archivos: ColoresGlomex.jsx/.css, src/utils/coloresMensaje.js (agruparPorGama), tests/coloresMensaje.test.js, tests/e2e/landing-colores.spec.js
- Pruebas (verificadas por el Tech Lead): `npm test` 165/165; build ok (LandingPage 64.20 kB). Capturas propias contra el servidor de desarrollo en 390×844 y 1280×800, sin errores de JS. Según el agente, E2E públicos 59 pasados y 1 omitido.
- Decisiones: la pila muestra los colores más recientes; panel lateral en escritorio y bottom sheet en móvil. Se acepta la flecha "hacia arriba" en escritorio como detalle menor.
- Estado: aceptado. Pendiente: revisión del dueño y commit.
- 2026-12-04: el dueño revisó en local y aprobó el commit del catálogo de colores (TAREA-009 a 014).
- 2026-12-04: con aprobación del dueño, push de 4 commits a origin/main (1792232..1317e3c). Vercel desplegó y se verificó en https://www.fullpartyuruapan.com.mx/?gama=chrome#colores (Chrome · 33, 33 fotos, sin errores).
- 2026-12-04: hallazgo. El CI no corrió para el push: no hay corridas desde el 26-oct; probablemente GitHub desactivó el workflow por inactividad. Además falla desde agosto en `npm audit --omit=dev`: 3 vulnerabilidades altas (react-router ≤7.18.4 vía react-router-dom, ws ≤8.22.2). Ambas cosas preexistentes. Se propone TAREA-015.
- 2026-12-04: el dueño aprobó la TAREA-015 (actualizar react-router-dom/ws y reactivar el workflow de CI). Se apagó el servidor de desarrollo local.

## 2026-12-04 · [TAREA-015] CI y vulnerabilidades (revisión del Tech Lead)
- Pedido por: dueño
- Archivos: package.json, package-lock.json, .github/workflows/security.yml, docs/agents/seguridad-devops.md
- Cambio: react-router-dom ^7.18.5 (lock 7.18.5), override ws ^8.23.0 (lock 8.23.1). Acciones a checkout@v5, setup-node@v5 y upload-artifact@v6; node-version 22. Workflow reactivado (estaba en disabled_inactivity).
- Pruebas (verificadas por el Tech Lead): `npm audit --omit=dev` sin vulnerabilidades; `npm test` 165/165. CI run 47403255224 en verde (audit, build, unitarias, E2E). Producción revisada después del despliegue: /?gama=retro#colores, /sucursales y /blog sin errores.
- Incidente: el proceso de Vite (PID 24320) siguió vivo después del TaskStop del shell, lo que provocó un EPERM en el `npm ci` del agente. El Tech Lead lo detuvo a mano (el dueño había pedido apagarlo). Lección: al detener un servidor de desarrollo, verificar que el puerto quede libre.
- Estado: integrado (b295be8, push hecho)

## 2026-12-04 · [TAREA-016] Detector de color por foto (prueba de factibilidad)
- Pedido por: dueño
- Archivos: ninguno en el repo. Prototipo en el scratchpad (match_proto.py). Evidencia en Desktop/Muestras colores clientes/.
- Cambio: color de referencia de los 144 globos (mediana Lab de los píxeles de tono medio) y comparación ΔE2000 contra muestras de 15×15 px tomadas dentro del globo, en 4 fotos reales de clientes.
- Pruebas: 11 globos con el color surtido confirmado por el dueño. El correcto quedó 1º en 2/11 y en el top 3 en 3/11; el filtro Mate/Metálico no mejora (2/11 y 3/11). Hay errores con ΔE bajo, es decir, falsa confianza (Dorado → Campo de oro con ΔE 2.2; el Dorado real quedó 25º).
- Conclusión: no factible. La luz, los reflejos metálicos y la compresión alteran el color más que la diferencia entre colores Glomex vecinos. El recorte que propuso el dueño no ayuda porque las muestras ya eran internas al globo.
- Estado: cerrada. El dueño delegó la decisión: TAREA-018 (link de propuesta) ahora y TAREA-019 (comparación visual sin detector) en cola.

## 2026-12-04 · [TAREA-018] Link de propuesta (revisión del Tech Lead)
- Pedido por: dueño (decisión delegada al Tech Lead)
- Archivos: ColoresGlomex.jsx/.css, src/utils/coloresMensaje.js, tests/coloresMensaje.test.js, tests/e2e/landing-colores.spec.js
- Pruebas (verificadas por el Tech Lead): `npm test` 169/169; build ok (LandingPage 67.18 kB). Prueba rápida en el servidor de desarrollo con /?colores=CH-33,RE-21,ES-05#colores: panel abierto con aviso, 3 colores agrupados, pestaña Chrome y mensaje correcto. Según el agente, E2E públicos 71 pasados y 1 omitido.
- Decisiones aceptadas: el link usa el orden del panel; toast arriba con el panel abierto; hasta 5 códigos desconocidos visibles.
- Estado: espera la revisión del dueño en local.
- Ajuste del Tech Lead tras la revisión del dueño: el anillo de foco del botón cerrar del panel quedaba cortado en el borde derecho; se metió hacia dentro (`outline-offset: -3px`). Solo CSS.

## 2026-12-04 · Ronda de mejoras ("aplica todas")
- Pedido por: dueño. Aplicar las 8 mejoras propuestas y desactivar temporalmente los enlaces al catálogo PWA.
- Reparto en paralelo, con archivos que no se cruzan:
  - FP-a: TAREA-021, 022a y 024, en ColoresGlomex y coloresMensaje.
  - FP-b: TAREA-020, en header, footer, landing y páginas.
  - FA: TAREA-022b.
  - BD: TAREA-022c (solo el archivo), 023, 006 y 007.
  - SD: TAREA-017 y 025.
  - QA: TAREA-005.
- TAREA-019 queda en cola hasta que termine FP-a, porque toca los mismos archivos.
- Requieren aprobación explícita: aplicar la migración RLS de TAREA-022c en Supabase, y TAREA-008 (consultas al vivo y archivar el SQL de la raíz).
- Agotados: van en `configuracion`, clave `colores_agotados`, con la lista de códigos. Sin la política RLS el público no la puede leer y la UI no muestra nada, sin fallar.

## 2026-12-04 · [TAREA-022b] Editor de agotados en admin (revisión del Tech Lead)
- Archivos: `src/pages/admin/tienda/{tiendaColoresAgotados.js, hooks/useColoresAgotados.js, components/ColoresAgotadosSection.jsx, TiendaPage.jsx}` y `tests/tiendaColoresAgotados.test.js`.
- Formato: `valor` es JSONB y se guarda como arreglo de códigos en mayúsculas, ordenado y sin repetidos. Se usa `setConfigEntries`, que ya existía. El permiso es `configuracion.edit`; sin él la sección es de solo lectura.
- Pruebas (según el agente): 176/176 unitarias y build ok. No se probó en el navegador porque no hay sesión de admin; queda para la revisión del dueño.
- Estado: aceptado. Falta integrar el resto de la ronda y la aprobación de la RLS de TAREA-022c.

## 2026-12-04 · [TAREA-022c/023/006/007] Backend (revisión del Tech Lead)
- 022c: la migración `20261204120000_configuracion_colores_agotados.sql` solo agrega `colores_agotados` a la política pública. NO está aplicada y espera la aprobación del dueño. Su test SQL no corrió porque Docker está apagado.
- 023: `api/colores-preview.js` y el rewrite `has` (query `colores` + user-agent de crawlers) van antes del catch-all; revisé el JSON. El `has` no se puede probar en local: hay que verificarlo en un preview deploy antes de producción, lo que implica un push a una rama y requiere aprobación.
- 006: `/p/:slug` ahora usa `catalog_products` (activo = true; RLS pública ya existente, pero definida solo en el SQL de la raíz). Ningún código actual genera links `/p/`. Se quitó el precio de la vista previa porque en v2 el precio va por presentación.
- 007: `INSTALACION.md` reescrito; los pasos dudosos quedan marcados "pendiente de confirmar".
- Pruebas (según el agente): 191/191 y build ok.
- Estado: aceptado. Falta integrarlo con la ronda.

## 2026-12-04 · [TAREA-005] E2E admin con respuestas simuladas (revisión del Tech Lead)
- 5 specs (inventory, orders, product-list, workspace, quick-product) agrupados en `npm run test:e2e:admin-mock`, con `--workers=1`. Resultado (según el agente): 10/10 en 6 corridas. Con varios workers se pasan del tiempo de espera por falta de CPU en la máquina compartida; no es un bug.
- El Tech Lead agregó el paso "Admin E2E tests (mocked)" a `.github/workflows/security.yml`. Se validará en el primer CI.
- Estado: aceptado.

## 2026-12-04 · [TAREA-020] Desactivar enlaces al catálogo PWA (revisión del Tech Lead)
- Aceptado. El interruptor es `CATALOGO_PWA_ACTIVO = false` en `src/data/siteLinks.js`. Se ocultan "Compra por categoría", Novedades y el buscador del hero, y los CTA ahora llevan a /#colores. /catalogo sigue funcionando si se entra directo.
- Completado por el Tech Lead (la app instalada seguía abriendo el catálogo):
  - `AppRouter`: la redirección standalone a /catalogo solo ocurre si el interruptor está activo.
  - `manifest.json`: `start_url` pasa a "/" (el `id` no cambia, para no duplicar la app instalada) y el acceso directo pasa a "Catálogo de colores" → /#colores.
  - `offline.html`: el botón Reintentar lleva a "/".
  - `sw.js`: CACHE_VERSION v4 → v5.
- Sin cambiar: sitemap y JSON-LD (la ruta sigue existiendo) y el evento de analítica `cta_catalogo_click`.
- Pendiente para el dueño: los textos de /como-funciona y de la tarjeta de Sucursales todavía describen pedir por el catálogo PWA.

## 2026-12-04 · [TAREA-017/025] Dependencias y Lighthouse (revisión del Tech Lead)
- 017: con `npm audit fix` sin --force, solo cambió el lock, todo dentro de los rangos de package.json. Pasó de 22 vulnerabilidades a 0. Falta `npm ci` local con el servidor detenido.
- 025: en móvil, `/` saca Performance 78 con LCP 4.6 s, y `#colores` saca 69. Mejoras propuestas: preload del hero, srcset de 320 px para las fotos de colores, CSS y logo. La oportunidad de Supabase en Novedades ya no aplica, porque Novedades quedó oculta en TAREA-020. Queda como TAREA-026, después de la 021, porque toca ColoresGlomex.

## 2026-12-04 · Aprobaciones del dueño ("si aplicalos")
- Aprobó: aplicar la RLS de TAREA-022c, TAREA-008 (consultas de solo lectura al vivo y archivar el SQL de la raíz) y TAREA-027 (reescribir textos).
- En esta máquina no hay CLI de Supabase ni credenciales. El dueño ejecutará el SQL en el SQL Editor del panel.

## 2026-12-04 · [TAREA-022c] Aplicada en vivo
- El Tech Lead aplicó la migración `20261204120000_configuracion_colores_agotados.sql` con `npx supabase db query --remote --yes`, con aprobación del dueño ("si aplicalos").
- Antes de aplicarla se comprobó (en solo lectura) que la política viva era idéntica a la del repo. Después: `qual` incluye `colores_agotados`, y anon lee configuracion por REST. La fila `colores_agotados` todavía no existe; se crea al guardar desde el admin.
- Descubrimiento: la CLI de Supabase sí está disponible por npx y tiene sesión iniciada (proyecto catalogo_test, PG17). Las escrituras piden `--yes`, que solo se usa con aprobación del dueño.

## 2026-12-04 · [TAREA-021/022a/024] Medida y cantidad, agotados y evento por color (revisión del Tech Lead)
- Aceptado.
  - Formato de línea: `• Chrome · Dorado mate (CH-33) — 12" × 50 pzas`.
  - Link: `CODIGO[:medida][:cantidad]`; los links viejos siguen funcionando.
  - Agotados: etiqueta "Agotado" y botón + deshabilitado; en el mensaje la línea termina con "(agotado)".
  - GA: un evento `colores_color_enviado` por color.
- Pruebas (según el agente): 191/191 y E2E públicos 97 pasados + 1 omitido. Se ajustaron 2 aserciones E2E y 3 deepEqual al nuevo formato aprobado; no se quitó ninguna aserción.
- Pendiente para el dueño: registrar `codigo`, `gama` y `medida` (dimensiones) y `cantidad` (métrica) en GA4 para ver el reporte.

## 2026-12-04 · [TAREA-008] Fase 1 (revisión del Tech Lead)
- Hechas las 3 consultas de solo lectura contra la base viva con la CLI (`--read-only`). Snapshots en `supabase/inspect/snapshot-20261204-{1,2,3}.json`, añadidos a .gitignore porque el historial incluye el correo del dueño.
- Estado vivo: 28 tablas en public. Hay dos de respaldo (`productos_backup_v1`, `catalog_v1_object_backup`). El historial de migraciones remoto tiene nombres `catalog_v2_00X` y no coincide con los archivos de `migrations/`.
- La política aplicada hoy (022c) no está en el historial, porque se aplicó como query. El baseline la capturará.
- Fase 2: se autorizan el baseline, su validación en local y el archivado con git mv (aprobado). Necesitan aprobación aparte: `migration repair` (escribe el historial vivo), borrar las tablas de respaldo y el seed.

## 2026-12-04 · [TAREA-027] Textos del flujo de pedido (revisión del Tech Lead)
- Aceptado.
  - /como-funciona: 4 pasos nuevos y una sección "Otras formas de pedir" (link de propuesta y otros productos).
  - Sucursales: tarjeta reescrita.
  - Meta SEO de /como-funciona: actualizada.
  - Los textos viejos se restauran si `CATALOGO_PWA_ACTIVO` vuelve a true.
- El Tech Lead ajustó `public-catalog.spec.js:249` para que la aserción dependa del flag.
- TAREA-027b (mismo agente): PASOS y FAQ de LandingPage. El FAQ en JSON-LD de `index.html` lo hará el Tech Lead cuando termine la TAREA-026, que también edita `index.html`.
- 2026-12-04 · [TAREA-027b] Aceptado: los PASOS y 3 FAQ de LandingPage ahora dependen del flag; según el agente, 193/193. El fallo de `landing-colores.spec.js:300` (miniatura con `src` de 480) lo causa la TAREA-026 en curso (srcset de 320) y lo debe ajustar ese agente.

## 2026-12-04 · [TAREA-008] Fase 2 (revisión del Tech Lead)
- Aceptado.
  - Baseline: `20261204200000_baseline_live_schema.sql`, generado del JSON vivo; en Docker PG17 da 0 diferencias.
  - Archivo: SQL de la raíz y 15 migraciones en `supabase/legacy/`. El `008` quedó como DO_NOT_RUN, con una guarda RAISE.
  - Harness: corre sobre el baseline (PG17).
- El Tech Lead hizo el respaldo de solo lectura del historial remoto (`snapshot-20261204-migration-history.json`, en .gitignore) y actualizó CLAUDE.md, AGENTS.md, INSTALACION.md y README.md. Hasta que se haga el repair, no se debe correr `db push` contra producción. Los docs históricos de `docs/catalog-v2/` y REFACTOR_NOTES no se cambian.
- Hallazgo verificado en vivo (solo lectura): anon tiene `arwdDxtm` sobre `profiles` y `awdDxtm` sobre `profiles_pending` (incluye TRUNCATE). RLS está activa y PostgREST no expone TRUNCATE, así que el riesgo práctico es bajo, pero hay que endurecerlo. Se propone migración de hardening (requiere aprobación).
- Pendiente de aprobación del dueño: repair del historial, tablas de respaldo, seed y hardening.

## 2026-12-04 · [TAREA-026] Performance móvil (revisión del Tech Lead)
- Aceptado.
  - `/`: Performance 78 → 88, LCP 4.62 → 3.45 s (dentro del presupuesto).
  - `#colores`: Performance 69 → 77; el LCP sigue en 4.51 s y es poco fiable porque Chrome lo invalida tras el scroll al ancla.
  - Variantes de colores en 320 px (144 archivos) y logo webp de 96 px.
  - Nombre accesible del logo: ahora "Full Party Mayoreo · Uruapan".
- El Tech Lead actualizó el FAQ del JSON-LD en `index.html` (TAREA-027).

## 2026-12-04 · Integración de la ronda (Tech Lead)
- Árbol completo: `npm test` 194/194; build ok; `test:e2e:public` 97 pasados + 1 omitido; `test:e2e:admin-mock` 10/10.
- Antes del commit: `npm ci` para alinear `node_modules` con el lock de TAREA-017, con el servidor de desarrollo detenido.

## 2026-12-04 · [TAREA-008] Repair del historial (aprobado: "Si corrige")
- El dueño aprobó el repair y el hardening de grants. Las tablas de respaldo y el seed se dejan como recomendó el Tech Lead (no se borran ni se crea seed).
- El Tech Lead ejecutó con la CLI (`--remote --yes`): `migration repair --status reverted` de las 27 versiones remotas (coinciden con el respaldo) y `--status applied 20261204200000`.
- Verificación con `migration list`: una sola fila, 20261204200000, igual en local y en remoto. Se quitó de CLAUDE.md y AGENTS.md la advertencia de no correr `db push`.
- Siguiente: migración de hardening de grants (TAREA-029, Backend), probada en Docker antes de aplicarla.

## 2026-12-04 · [TAREA-029] Hardening de grants (aplicado)
- Revisado y aceptado (`20261204210000_harden_grants.sql`; la prueba SQL 96 pasa en Docker).
- El Tech Lead hizo `db push --remote --dry-run` (solo esa migración) y luego `db push --yes`, con aprobación del dueño ("Si corrige").
- Verificación en vivo:
  - ACL de `profiles`: `authenticated=rw`, sin anon.
  - ACL de `profiles_pending`: `authenticated=arwd`, sin anon.
  - `migration list`: 2 filas, iguales en local y remoto.
  - Por REST, anon recibe 401 en `profiles`; `configuracion` y `catalog_list_cards` siguen en 200.
- Pendiente: que el dueño haga una prueba manual de invitar a un usuario, registrarlo y cambiarle el rol.

## 2026-12-04 · [TAREA-028] Varias medidas por color (revisión del Tech Lead)
- Aceptado. Se revisó la captura de 390px (Rojo en 3 medidas, resumen "1 color · 3 medidas"). El Tech Lead verificó `npm test` 198/198 y el build. Según el agente, los E2E públicos dan 107 pasados + 1 omitido.
- Decisiones aceptadas:
  - El × de línea solo aparece con 2 o más líneas.
  - En el panel, las líneas se muestran en el orden en que se agregaron; en el mensaje y el link salen en el orden de medidas de la gama.
  - El parser ahora devuelve `lineas` en vez de `detalles`.
- 2026-12-04 · [TAREA-028] Ajuste del Tech Lead tras la revisión del dueño: con el sistema en modo oscuro, el input de piezas se veía oscuro (`index.html` declara `color-scheme: light dark` y el input no tenía fondo). Se agregó `background:#fff` y `color-scheme: light` en `.cg-section` y `.cg-sheet`. Verificado con Playwright en modo oscuro: el fondo es blanco.

## 2026-12-04 · TAREA-030 y TAREA-031 (pedidas por el dueño)
- 030: el buscador busca en todas las gamas, con etiqueta de gama, botón × para limpiar y Enter para agregar si hay un único resultado.
- 031: las imágenes salen de Desktop/Temporada Navidad (28 PNG, 43 MB) y se convierten a WebP de 900 y 480 px.
  - Activación automática por fecha (15 nov a 6 ene); se puede forzar con `?temporada=`. Fuera de temporada no se carga nada.
  - CTA de WhatsApp genérico ("me interesan los globos de temporada navideña"), sin tocar el flujo de pedidos.
  - Con reduced-motion no hay nieve ni rotación. Presupuesto: Lighthouse de / sin bajar más de 3 puntos.
- Al terminar, revisión del UI/UX reviewer de la sección navideña.

## 2026-12-04 · [TAREA-030] Buscador global (revisión del Tech Lead)
- Aceptado.
  - `buscarColores` busca en todas las gamas y exige que cada palabra coincida con el nombre, la gama o el código.
  - Botón × de 44px y Escape para limpiar; Enter agrega si hay un único resultado, con aria-live.
  - Se ocultan "Compartir esta gama" y `coincidenciasEnOtrasGamas`.
- Pruebas (según el agente): 204/204 y E2E públicos 127 pasados + 1 omitido.
- Lección: cuando varios agentes corren E2E a la vez, compartir `dist/` provoca fallos intermitentes. Desde ahora cada agente compila en su propio `--outDir`.

## 2026-12-04 · [TAREA-031/032] Temporada navideña y revisión UI/UX (Tech Lead)
- 031 aceptado.
  - Sección #temporada tras el hero, con escaparate de 28 productos y marquesina.
  - Nieve CSS, gorro y guirnalda en el header.
  - Activación por fecha (15 nov a 6 ene), con `?temporada=`.
  - Lighthouse de / sigue en 87-88.
  - Los nombres de los 28 productos quedan para que el dueño los revise.
- 032 (UI/UX): sin bloqueantes. El Tech Lead aplicó los ajustes rápidos:
  - En celular, escaparate más chico (16.5rem) y marquesina oculta (<640px).
  - Kicker a 0.75rem.
  - Placeholder del buscador: "Busca un color (rojo, CH-33)".
  - Opacidad de la nieve: de 0.55-0.85 a 0.4-0.7.
  - Pausa del escaparate solo con mouse (pointerType).
  - Pestaña activa sin subrayado durante la búsqueda.
- 017: el Tech Lead corrió `npm ci` con el servidor detenido. Resultado: vite 7.3.8 y `npm audit` en 0. Al detener el servidor de desarrollo, Vite y el preview de TAREA-029 seguían vivos (PIDs 19308 y 9072) y se terminaron a mano.

## 2026-12-04 · Publicación de la ronda (Tech Lead)
- Commits: 19f2a9c (db), 6196daf (sitio) y 275d0e6 (middleware), en main con aprobación del dueño ("Si subelo" / "Subelo directo").
- La preview de Vercel no se pudo abrir: la CLI local está logueada en otra cuenta (riverawebdev), no en la del proyecto (riantorres1975), y la preview está protegida.
- Encontrado en producción: el rewrite `has` de vercel.json no aplica a "/" porque index.html se sirve antes desde el filesystem. Se reemplazó por Routing Middleware (`middleware.js`, con test).
- Verificado en producción:
  - WhatsApp recibe og:title "Propuesta de colores", la descripción con nombres y la foto del primer color.
  - iPhone/Googlebot reciben la SPA y la home da 200.
  - Están presentes #temporada, el gorro, la nieve y la guirnalda; hay 0 enlaces a /catalogo.
  - El mensaje de WhatsApp con varias medidas sale correcto y no hay errores de JS.
- Pendiente:
  - El hero todavía dice "haz tu pedido en línea".
  - El dueño debe probar invitar a un usuario y cambiarle el rol (TAREA-029).
  - El dueño debe revisar los nombres de los 28 productos navideños.

## 2026-12-05 · TAREA-019 y TAREA-033 lanzadas
- El dueño dijo "continua". 019 ya estaba aprobada (ronda "aplica todas" y decisión delegada). 033 se lanza bajo la aprobación de reescribir textos de la TAREA-027.
- 019 incluye:
  - sin detector automático;
  - la foto no sale del dispositivo;
  - recorte propio sin librerías;
  - tutorial animado en CSS/SVG;
  - carga diferida.

## 2026-12-05 · [TAREA-019/033] Compara tu foto y texto del hero (revisión del Tech Lead)
- Aceptado. Se revisaron las capturas 04 (recorte) y 05 (miniatura fija).
- La foto no sale del dispositivo; el E2E comprueba que no haya POST, PUT ni PATCH.
- La miniatura usa z-index 42, entre la barra (40) y el toast (45).
- "Ver junto a mi foto" funciona en el diálogo de color.
- Hero: "arma tu lista para pedirla por WhatsApp", dependiente del flag.
- El Tech Lead verificó `npm test`: 216/216. Según el agente, los E2E públicos dan 141 pasados + 1 omitido.
- Nota: el agente usó `git stash`/`pop` con LEAD.md modificado y lo recuperó intacto. Desde ahora queda prohibido el stash en el árbol compartido.
- 2026-12-05: el dueño aprobó la publicación ("SI").

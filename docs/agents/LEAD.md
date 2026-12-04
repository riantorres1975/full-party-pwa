# Bitácora · Tech Lead

Registro de tareas asignadas, decisiones y aprobaciones del dueño. Formato: ver [README.md](README.md).

## Tareas

| ID | Tarea | Agente | Estado |
|---|---|---|---|
| TAREA-001 | Actualizar CLAUDE.md y AGENTS.md | Tech Lead | integrado (d871fde) |
| TAREA-002 | Crear agentes y bitácoras | Tech Lead | integrado (commit "docs: add agent team definitions and logs") |
| TAREA-003 | Inventario SQL raíz vs `supabase/migrations/` (solo reporte) | Backend / Datos | completado: no hay fuente de verdad única del esquema |
| TAREA-004 | Línea base: `npm test` + E2E públicos | QA / Testing | completado: 156/156 unit, build ok, E2E 29 pasados + 1 omitido a propósito |
| TAREA-005 | Sumar a la línea base los E2E admin que usan respuestas simuladas | QA / Testing | propuesta |
| TAREA-006 | Arreglar `api/product-preview.js` (consulta `productos`, tabla eliminada) | Backend / Datos | propuesta |
| TAREA-007 | Actualizar `INSTALACION.md` (hoy instala el esquema V1) | Tech Lead | propuesta |
| TAREA-008 | Fuente de verdad del esquema: baseline, reparación del historial y archivo de SQL raíz | Backend / Datos | requiere aprobación del dueño |
| TAREA-009 | Catálogo de colores: recorte de fotos y lista de colores | Tech Lead | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-010 | Catálogo de colores: sección #colores en la landing y redirección de "Explorar globos de látex" | Frontend Público | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-011 | Catálogo de colores: revisión UI/UX en móvil | UI/UX | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-012 | Catálogo de colores: pruebas contra la línea base | QA / Testing | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-013 | Catálogo de colores: ajustes de UI/UX aceptados de TAREA-011 | Frontend Público | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-014 | Catálogo de colores: lista de elegidos estilo carrito, con miniaturas | Frontend Público | integrado (commit "feat(landing): add Glomex color catalog") |
| TAREA-015 | CI: reactivar el workflow de GitHub Actions y corregir las 3 vulnerabilidades altas (react-router, ws) | Seguridad + DevOps | integrado (b295be8); CI en verde |
| TAREA-016 | Encontrar el color por foto (comparar contra los 144 colores Glomex) | Tech Lead | cerrada: no factible (2/11 aciertos) |
| TAREA-017 | Vulnerabilidades en dependencias de desarrollo (22, vía lighthouse/puppeteer) | Seguridad + DevOps | propuesta |
| TAREA-018 | Link de propuesta: ?colores=CÓDIGOS precarga la lista; botón para compartir la lista | Frontend Público | revisado por el Tech Lead; espera la revisión del dueño |
| TAREA-019 | "Compara tu foto": recorte + foto fija sobre el catálogo + tutorial animado, sin detector automático | Frontend Público | en cola (después de TAREA-018) |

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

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

# Bitácora · Tech Lead

Registro de tareas asignadas, decisiones y aprobaciones del dueño. Formato: ver [README.md](README.md).

## Tareas

| ID | Tarea | Agente | Estado |
|---|---|---|---|
| TAREA-001 | Actualizar CLAUDE.md y AGENTS.md | Tech Lead | integrado (d871fde) |
| TAREA-002 | Crear agentes y bitácoras | Tech Lead | integrado (commit "docs: add agent team definitions and logs") |
| TAREA-003 | Inventario SQL raíz vs `supabase/migrations/` (solo reporte) | Backend / Datos | pendiente de aprobación |
| TAREA-004 | Línea base: `npm test` + E2E públicos | QA / Testing | pendiente de aprobación |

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

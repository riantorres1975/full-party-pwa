# Bitácoras del equipo de agentes

Cada agente registra **todo** cambio o prueba en su bitácora, en orden cronológico con la entrada más reciente al final. El Tech Lead coordina, revisa e integra, y lleva `LEAD.md`.

| Agente | Definición | Bitácora |
|---|---|---|
| Tech Lead (sesión principal) | — | [LEAD.md](LEAD.md) |
| Frontend Público | `.claude/agents/frontend-publico.md` | [frontend-publico.md](frontend-publico.md) |
| Frontend Admin | `.claude/agents/frontend-admin.md` | [frontend-admin.md](frontend-admin.md) |
| Backend / Datos | `.claude/agents/backend-datos.md` | [backend-datos.md](backend-datos.md) |
| QA / Testing | `.claude/agents/qa-testing.md` | [qa-testing.md](qa-testing.md) |
| Seguridad + DevOps | `.claude/agents/seguridad-devops.md` | [seguridad-devops.md](seguridad-devops.md) |
| UI/UX Reviewer | `~/.claude/agents/uiux-expert-reviewer.md` (global) | [uiux.md](uiux.md) |

## Formato de entrada

```markdown
## AAAA-MM-DD · [TAREA-NNN] Título corto
- Pedido por: Tech Lead
- Archivos: ruta/a/archivo.js, ...
- Cambio: qué se hizo y por qué
- Pruebas: `comando` → resultado (pasó/falló + salida relevante)
- Estado: listo para revisión | integrado (commit abc1234) | rechazado (motivo) | bloqueado (motivo)
```

Reglas:
- Ninguna entrada se borra ni se reescribe. Las correcciones se agregan como una entrada nueva.
- Las pruebas fallidas también se registran, con la salida real.
- El número `TAREA-NNN` lo asigna el Tech Lead en `LEAD.md`.

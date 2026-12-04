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

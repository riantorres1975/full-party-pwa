# Bitácora · Seguridad + DevOps

Formato y reglas: ver [README.md](README.md).

## 2026-12-04 · [TAREA-015] Reactivar CI y corregir vulnerabilidades altas de producción
- Pedido por: Tech Lead (actualización de dependencias y reactivación del workflow aprobadas por el dueño)
- Archivos: package.json, package-lock.json, .github/workflows/security.yml
- Cambio:
  - `react-router-dom` `^7.17.0` (lock 7.18.1) → `^7.18.5` (lock 7.18.5); `react-router` 7.18.1 → 7.18.5. Es la versión mínima corregida (vulnerable: react-router 6.0.0–7.18.4).
  - Override `ws` `^8.21.0` (lock 8.21.0) → `^8.23.0` (lock 8.23.1; vulnerable: 8.0.0–8.22.2, GHSA-37g9-w4hg-h9qr).
  - Transitiva arrastrada por react-router: `set-cookie-parser` 2.7.2 → 2.7.3. Sin dependencias nuevas, sin cambios de versión mayor, sin tocar devDependencies.
  - Changelog de react-router 7.18.2–7.18.5: endurecimiento de CSRF en RSC, escape en meta refresh de RSC, límites al manifiesto en SSR, validación de turbo-stream, mejor rendimiento de matching en rutas largas, validación adicional de URL en navegaciones/redirects del cliente y no llamar `startViewTransition` en la hidratación. Para la SPA con BrowserRouter solo aplican los dos últimos; `src/` no usa `viewTransition`, `redirect()` ni `navigate()` a URLs absolutas, así que no hay impacto esperado.
  - Workflow: `actions/checkout@v4` → `@v5`, `actions/setup-node@v4` → `@v5`, `actions/upload-artifact@v4` → `@v6` (las tres corren en node24; las v4 corren en node20, deprecado) y `node-version: 20` → `22` (igual que la versión local, 22.20.0). setup-node v5 solo activa caché automática si existe `packageManager` en package.json (no existe); se mantiene `cache: npm`.
  - Estado del workflow: `gh api .../actions/workflows` → "Quality and Security" (id 259231942) `state: disabled_inactivity`. Actions sí está habilitado en el repo (`enabled: true, allowed_actions: all`). Reactivado con `gh workflow enable 259231942` → `state: active`.
- Pruebas (Node 22.20.0, npm 10.9.3):
  - Antes: `npm audit --omit=dev --audit-level=moderate` → 3 altas (react-router, react-router-dom, ws), exit 1.
  - Después: `npm audit --omit=dev --audit-level=moderate` → "found 0 vulnerabilities", exit 0.
  - `npm audit` completo (incluye dev): 22 vulnerabilidades (3 moderadas, 19 altas) en devDependencies (p. ej. zod vía chromium-bidi/puppeteer-core de lighthouse). Fuera del alcance; no se tocaron.
  - `npm ci` en la carpeta del repo → falló con EPERM al borrar `node_modules/@esbuild/win32-x64/esbuild.exe`, bloqueado por el servidor de desarrollo del dueño (`npm run dev -- --host`, PID 24320). No se detuvo ese proceso; `node_modules` se restauró con `npm install` (sin cambios extra al lock) y el servidor en :3000 sigue respondiendo 200. Mientras `node_modules` estaba incompleto, `npm test` dio 163 pruebas con 2 fallos; es un artefacto de esa instalación rota y no se repite (ver abajo).
  - Verificación limpia en un clon del repo con el package.json y el lock nuevos: `npm ci` → 451 paquetes, exit 0; `npm audit --omit=dev --audit-level=moderate` → 0, exit 0; `npm test` → 165/165 pasaron (línea base: 165); `npm run build` → OK; `npm run test:e2e:public` (con VITE_SUPABASE_URL/ANON_KEY placeholder y VITE_WHATSAPP_NUMBER=521234567890) → 59 pasados, 1 omitido (línea base: 59/1).
  - En el repo tras restaurar: `npm test` → 165/165 pasaron.
- Estado: integrado en commit local en main (sin push; el Tech Lead hace push y vigila la corrida de CI).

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

## 2026-12-04 · [TAREA-017] Vulnerabilidades en dependencias de desarrollo
- Pedido por: Tech Lead (dueño: "aplica todas")
- Archivos: package-lock.json (package.json no se tocó; su diff actual en `test:e2e:public` y `test:e2e:admin-mock` es de otros agentes)
- Cambio:
  - Antes: `npm audit` → 22 (3 moderadas, 19 altas, 0 críticas), todas de desarrollo (`npm audit --omit=dev` → 0). Origen: lighthouse → puppeteer-core → chromium-bidi → zod; @axe-core/cli → chromedriver → axios/follow-redirects, proxy-agent/pac-proxy-agent/get-uri/basic-ftp, socks/ip-address, extract-zip; cadena de build vite 7.3.5 (launch-editor y middleware del servidor dev), postcss 8.5.13 (+ nanoid, source-map-js), postcss-selector-parser, terser 5.46.2, browserslist, brace-expansion, baseline-browser-mapping.
  - `npm audit fix` (sin `--force`), en un clon de scratch para no tocar node_modules bajo el servidor dev del Tech Lead (:3000). Solo cambia el lock, dentro de los rangos de package.json; sin dependencias directas nuevas ni quitadas, sin cambios mayores en directas. Principales: vite 7.3.5→7.3.8, postcss 8.5.13→8.5.34, terser 5.46.2→5.51.4, @axe-core/cli 4.11.1→4.14.1 (chromedriver 147→154), puppeteer-core 25.3.0→25.19.0, chromium-bidi 16.0.1→157.0.8090-0, zod 3.25.76→4.6.7 (transitiva de chromium-bidi), axios 1.18.0→1.22.0, follow-redirects 1.16.0→1.16.3, ip-address 10.2.0→10.7.7, nanoid 3.3.11→3.3.20, source-map-js 1.2.1→1.3.0. Lighthouse sigue en 13.4.1 y esbuild no cambió. Lock: 451→433 paquetes.
  - No hizo falta ningún `overrides` nuevo.
  - CI: `security.yml` corre `npm audit --omit=dev --audit-level=moderate` (solo producción). Sigue en 0.
- Pruebas (Node 22.20.0):
  - Clon con el lock nuevo: `npm ci` → OK; `npm audit` → 0 vulnerabilidades; `npm audit --omit=dev --audit-level=moderate` → 0, exit 0; `npm run build` (vars placeholder) → OK; `npm test` → 169/169 pasaron; E2E públicos (public-catalog + landing-colores, `E2E_BASE_URL` contra un preview propio en :4191) → 71 pasaron, 1 omitido; Lighthouse 13.4.1 con puppeteer-core 25.19/zod 4 corre bien (ver TAREA-025).
  - Repo, con el lock copiado: `npm audit` → 0, exit 0; `npm audit --omit=dev --audit-level=moderate` → 0, exit 0.
  - No se corrió `npm install` en el repo: reemplazaría vite bajo el servidor dev de :3000. `node_modules` local sigue con las versiones viejas hasta que el Tech Lead corra `npm ci` con el servidor detenido.
- Estado: listo para revisión

## 2026-12-04 · [TAREA-025] Auditoría Lighthouse móvil de la landing
- Pedido por: Tech Lead
- Archivos: ninguno de la app. Reportes en test-results/tarea-025/ (3 corridas por escenario, JSON + HTML, más npm-audit-antes.json). Ojo: Playwright borra `test-results/` en cada corrida, así que se pueden perder; hay copia en el scratch del agente.
- Cambio: solo reporte. Build de HEAD (ecad54d) con el lock de TAREA-017 y las vars placeholder de CI, `vite preview` en 127.0.0.1:4191, `lighthouse --form-factor=mobile` (throttling simulado por defecto), con user-data-dir propio por corrida (sin él, chrome-launcher falla en Windows con EBUSY al limpiar el perfil y no escribe el reporte). No se usó `npm run quality:lighthouse` porque fija el puerto 4173, que otros agentes comparten.
- Resultados (rango de 3 corridas, mediana entre paréntesis):
  - `/`: Perf 77–79 (78) · A11y 100 · BP 96 · SEO 100 · LCP 4.61–4.72 s (4.62) · TBT 17–111 ms (89) · CLS 0–0.001 · peso 353 KiB, 57 requests.
  - `/?gama=chrome#colores`: Perf 56–79 (69) · A11y 100 · BP 96 · SEO 100 · LCP 4.29–5.20 s (4.65) · TBT 144–813 ms (463) · CLS 0 · peso 260–1101 KiB (depende de cuántas fotos alcanzan a bajar; en la corrida completa: 33 fotos chrome ≈ 570 KiB + gtag 179 KiB). El scroll al ancla dispara GA (`index.html`, carga al primer scroll). Hay ruido de CPU porque otros agentes corrían en paralelo.
  - Las dos rutas superan el presupuesto móvil de LCP (4000 ms) y quedan por debajo del de performance (80). BP 96 = `errors-in-console` por las peticiones a placeholder.supabase.co; es un artefacto del entorno.
- Las 5 oportunidades principales:
  1. LCP del hero (`src/components/landing/HeroPartyStage.jsx:25` + `index.html`): el LCP es `landing-globos-640.webp`, con element render delay ≈1.07 s. La imagen no aparece en el HTML inicial porque la pinta React. Corrección: un `<link rel="preload" as="image" imagesrcset imagesizes fetchpriority="high">` condicionado a `/`, como el script que ya existe para /catalogo. Beneficio estimado: 0.3–0.8 s de LCP.
  2. Fotos del catálogo de colores (`src/components/landing/ColoresGlomex.jsx:589` + `public/colores/glomex/**`): son de 480×480 y se muestran a ≈177 px. Corrección: generar una variante de ≈320 px y servirla con `srcset`/`sizes`. Lighthouse estima 376 KiB de ahorro con solo la gama chrome (≈11–13 KiB por foto); en las 144 fotos es ≈40–50 % del peso.
  3. Supabase en la landing (`src/components/landing/NovedadesSection.jsx:10`, `useCatalogCards` con realtime activo por defecto): carga un chunk de 45 KiB (73 % sin usar), la RPC catalog_list_cards y un WebSocket realtime desde la carga inicial. Corrección: pasar `{ realtime: false }` en la landing y montar la sección solo al acercarse al viewport. Beneficio estimado: 33 KiB de JS y ≈300 ms de LCP según Lighthouse, además de un socket menos.
  4. CSS render-blocking (`assets/index-*.css`, que sale de `src/index.css` y Tailwind): 13 KiB con 87 % sin usar en la landing. Beneficio estimado: ≈150 ms de FCP. Opciones: inline del CSS crítico o separar el CSS de las rutas que no son la landing.
  5. Logo del header (`src/components/PublicSiteHeader.jsx:54`): usa `icon-192.png` (25 KiB) para mostrarlo a 44 px. Corrección: usar un webp de 96 px, con ≈24 KiB de ahorro. En el mismo enlace, `label-content-name-mismatch`: el `aria-label="Inicio de Full Party"` no contiene el texto visible (auditoría informativa, A11y sigue en 100).
  - Nota: gtag (179 KiB, 42 % sin usar y long tasks de hasta 193 ms) es lo que más pesa en el TBT de #colores. Ya está diferido a idle/primer gesto; la otra opción sería subir el umbral del gesto.
- Pruebas: las corridas de arriba. Puerto 4191 liberado al terminar (Stop-Process del vite preview propio), :3000 del Tech Lead intacto (responde 200).
- Estado: listo para revisión

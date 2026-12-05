# AGENTS.md

This file provides guidance to Codex and other coding agents when working with code in this repository. Keep it in sync with CLAUDE.md.

## Commands

```bash
npm run dev               # Dev server on http://localhost:3000
npm run build             # Production build to dist/
npm run preview           # Preview build on http://localhost:4173
npm test                  # Unit tests (node --test, files in tests/*.test.js)
npm run test:e2e:public   # Playwright E2E, public catalog (no credentials needed)
npm run test:e2e          # All E2E; admin specs need E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD
npm run quality:lighthouse  # Build + Lighthouse audit
```

Run a single unit test: `node --test tests/precios.test.js`. Install Chromium once with `npx playwright install chromium`. See `docs/testing.md`.

CI (`.github/workflows/security.yml`): `npm audit` → build → `npm test` → public E2E, on push/PR to `main`.

## Architecture

React 18 + Vite 7 + Tailwind CSS + Supabase (PostgreSQL, Auth, Storage, Realtime). Deployed on Vercel.

### Routing

React Router DOM v7 in `src/AppRouter.jsx`. All routes are `React.lazy()`. The same file sets per-route SEO meta (`PAGE_META`), JSON-LD and page-view analytics.

- `/` → `pages/LandingPage.jsx`
- `/catalogo`, `/catalogo/*` → `routes/PublicCatalogRoute.jsx` → `pages/catalog-v2/CatalogV2Page.jsx`
- `/rastrear/:folio` → order tracking (`routes/TrackingRoute.jsx`)
- `/sucursales`, `/como-funciona`, `/destacados`, `/blog`, `/blog/:slug` → static pages
- `/admin/*` → `routes/AuthCatalogRoutes.jsx`: dashboard, pedidos, catalogo, clientes, usuarios, inventario, reportes, pagos, tienda. `/admin/registro` is the public invite-token registration.

Admin access: Supabase Auth session + RBAC. `PermissionsContext` reads the role from `profiles` (`admin`, `manager`, `empleado`, `viewer`, defined in `src/lib/roles.js`; permissions in `src/lib/permissions.js`). `VITE_ADMIN_EMAILS` is a secondary allowlist checked in `AuthCatalogRoutes.jsx`.

### Data layer (catalog v2)

- **Services** `src/services/catalog/`: `*Repository.js` files call Supabase. `*Model.js` files hold pure logic and are unit-tested. Put new data access here, not in components.
- **Hooks** `src/hooks/catalog/` wrap the services for components.
- **Pricing**: tiered by sale presentation, in `services/catalog/pricing.js` (`resolveUnitPrice`, `resolveNextTier`). `src/utils/precios.js` (`precios_mayoreo` JSONB) is legacy and only used by admin `ListaArticulos.jsx`.
- **Cart**: client-side and stored in localStorage (`services/catalog/cart.js`, `hooks/catalog/useCatalogCart.js`), then validated against the server via `pricingRepository.validateCart`. A legacy cart key is migrated.
- **Orders**: created through RPC `catalog_create_order` (`ordersRepository.js`). Fulfill and cancel are RPCs too. After creation, a WhatsApp message is built (`src/utils/whatsapp.js`). Public tracking uses RPC `buscar_pedido_por_folio` (`src/lib/pedidosPublicos.js`).
- Supabase client singleton: `src/lib/supabase.js`.

### Database

- Security relies on RLS and on `SECURITY DEFINER` RPCs.
- `supabase/migrations/` starts with `20261204200000_baseline_live_schema.sql`, generated from the live schema (TAREA-008). Add new changes as new migrations after it. SQL tests are in `supabase/tests/catalog-v2/` (PG17).
- Old SQL scripts are archived in `supabase/legacy/` (see its README). Never run them; `008_catalog_rollback.DO_NOT_RUN.sql` would destroy catalog v2.
- Live schema snapshots: `supabase/inspect/` (read-only queries; outputs are git-ignored).
- Catalog v2 design docs: `docs/catalog-v2/PHASE_*.md`.

### Serverless / hosting

- `api/product-preview.js`: Vercel function behind the `/p/:id` rewrite. It serves social-preview HTML to crawlers.
- `vercel.json` sets the SPA rewrite, the apex→www redirect, and security headers including the CSP. **Update `connect-src` / `img-src` in the CSP when adding an external origin.**

### Business config

The store name, WhatsApp number, branches (`VITE_SUC1_*`, `VITE_SUC2_*`), hours and social links all come from `VITE_*` env vars (see `.env.example`). They are injected into `index.html` by `vite-plugin-html` in `vite.config.js`. Some store settings are also editable in admin → tienda.

### PWA

- Service worker: `public/sw.js`. It has separate caches for the app shell, hashed assets (max 80) and images (LRU, max 150), plus an offline fallback (`public/offline.html`). **Bump `CACHE_VERSION` when changing caching behavior.**
- A custom Vite plugin emits `public-route-assets.json`. The SW uses it to precache the catalog route.
- Manifest: `public/manifest.json`. Install prompt: `src/hooks/usePWA.js`.

### Code splitting

Vite manual chunks: `vendor` (react, react-dom, react-router-dom), `supabase`, `recharts`. Everything else splits by lazy route.

## Conventions

- Language: UI text is Spanish (Mexican market). `src/i18n/{es,en}.json` and `useLanguage` provide translations. Code mixes Spanish and English.
- Styling: Tailwind with a custom theme in `tailwind.config.js` (`ink`, `cream`, `gold`, `fiesta`), plus CSS files for landing (`LandingPage.css`) and catalog (`catalog-v2.css`). Design tokens: `src/styles/tokens.js`.
- State: React hooks and contexts (`src/contexts/`) only. No state library.
- Components: shared UI in `src/components/ui/`, admin pieces in `src/components/admin/` (incl. `DataTable/`), public catalog in `src/components/catalog-v2/`, landing in `src/components/landing/`. Admin pages are feature folders: `src/pages/admin/<feature>/{components,hooks}`.
- Phone validation: Mexico-specific, in `src/utils/validarTelefono.js`.
- Pure logic gets a unit test in `tests/`.

## Agent team

Specialized agents work on this repo, coordinated by a Tech Lead (the main session). Roles: Frontend Público, Frontend Admin, Backend/Datos, QA/Testing, Seguridad+DevOps, and UI/UX reviewer. Each agent keeps a change/test log in `docs/agents/<agente>.md`, and the Tech Lead keeps `docs/agents/LEAD.md`. All changes go through the Tech Lead.

**Ask the owner before you:** apply migrations or RLS changes to the live Supabase, change pricing or the order/WhatsApp flow, delete files or features, add dependencies, push/open PRs/deploy, or make unrequested customer-visible changes.

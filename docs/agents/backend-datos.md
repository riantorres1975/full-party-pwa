# Bitácora · Backend / Datos

Formato y reglas: ver [README.md](README.md).

## 2026-12-04 · [TAREA-003] Inventario de SQL: raíz vs `supabase/migrations/`
- Pedido por: Tech Lead
- Archivos: ninguno modificado salvo esta bitácora. Revisados (solo lectura): los 25 `*.sql` de la raíz, las 14 migraciones de `supabase/migrations/`, `supabase/tests/catalog-v2/run_all.sh`, `docs/catalog-v2/PHASE_*.md`, `PHASE_7_CLEANUP.md`, `REFACTOR_NOTES.md`, `INSTALACION.md`, `src/**`, `api/product-preview.js`.
- Cambio: solo reporte. No se tocó ningún SQL ni código y no se ejecutó nada contra ninguna base.
- Método: `git log --follow` por archivo, extracción de DDL por archivo, grep de `.from()`, `.rpc()`, `storage.from()`, `postgres_changes` y columnas en `src/` y `api/`, cruce con las migraciones y con los documentos de despliegue (`PHASE_2_REMOTE_DEPLOYMENT.md` y `PHASE_7_CLEANUP.md` listan lo aplicado en remoto).

### Conclusión
No existe una fuente de verdad única. El esquema real resulta de: (a) SQL de la raíz aplicado a mano en el SQL Editor, (b) objetos creados desde el Dashboard sin SQL en el repo, y (c) las 14 migraciones del 2026-07-28. Esas migraciones no son autosuficientes: hacen `ALTER`/`RENAME`/`UPDATE` sobre objetos que solo crean los archivos de la raíz (`002`–`006`, `supabase_setup.sql`, etc.) o que no existen en ningún archivo del repo. La migración remota `remove_legacy_catalog_v1` (equivale a `007_catalog_remove_legacy.sql`) está aplicada según `PHASE_7_CLEANUP.md`, pero no está en `supabase/migrations/`. Tampoco hay `supabase/config.toml`.

### Clasificación (fecha = primer–último commit)
| Archivo | Fecha | Qué hace | Clasificación | Evidencia |
|---|---|---|---|---|
| `supabase_setup.sql` | 03-07→04-08 | Tablas `admins`, `productos`, `pedidos`, `configuracion`, `push_subscriptions`; RLS basada en `admins`; seed de productos; Realtime | VIGENTE (parcial) | Es el único SQL que crea `pedidos`, `configuracion` y `admins`, que siguen en uso (`pedidos` ×14 en `src`, `configAdmin.js`, `handle_new_user` lee `admins`). Sus políticas quedaron superadas por `supabase_security_hardening.sql`, que borra todas las políticas de esas tablas. `productos` es LEGACY (la borra `007`). `push_subscriptions` no se usa en `src` ni en `public`. Re-ejecutarlo ahora recrearía `productos`. |
| `supabase_rate_limit.sql` | 04-10→05-03 | `check_pedido_rate_limit()`, `check_pedido_duplicate()` y triggers `trg_*` | DUDOSO | `supabase_order_integrity.sql` renombra los triggers a `zzzz_*`. La migración `20260728163558` hace REVOKE/ALTER sobre `check_order_rate_limit()`, un nombre distinto que no está definido en el repo. Resolver con la consulta Q2/Q3. |
| `supabase_inventario_migration.sql` | 04-20 | Columnas `stock_*` en `productos` | LEGACY | `productos` se eliminó (`007`). El stock vive en `catalog_inventory`. |
| `supabase_profiles_migration.sql` | 04-20→07-20 | `profiles`, `profiles_pending`, `has_role()`, `handle_new_user()` v1, trigger `on_auth_user_created`, `update_profile_timestamp()` | VIGENTE | `profiles` (×4) y `profiles_pending` (×6) se usan en `src`. `has_role` sostiene todas las RLS. `handle_new_user` v1 fue superada por `supabase_invites_migration.sql`. `20260728163558` cambia el `search_path` de `has_role`, `handle_new_user` y `update_profile_timestamp` a `''`. |
| `supabase_invites_migration.sql` | 04-20→07-20 | `profiles_pending.token/expires_at`, `get_invite_by_token()`, `check_email_exists()` v2, `handle_new_user()` v2 | VIGENTE (parcial) | `get_invite_by_token` y `token`/`expires_at` se usan en `src`. `check_email_exists` fue redefinida en `20260728163857`. |
| `supabase_pagos_migration.sql` | 04-24 | `pedidos.pago_estado/metodo_pago/pago_fecha/pago_notas` + índices + backfill | VIGENTE | Columnas usadas en `usePedidosAdmin.js` (`PEDIDOS_SELECT_BASE`, `confirmarPagoPedido`). |
| `supabase_order_integrity.sql` | 07-20 | `canonicalize_public_pedido()` V1 (lee `productos`) + triggers `zzzz_check_pedido_*` | LEGACY / DUDOSO | `005` reescribe `canonicalize_public_pedido`, y `007` borra la función y su trigger. Los triggers `zzzz_*` tienen la misma duda que `supabase_rate_limit.sql`. |
| `supabase_security_hardening.sql` | 07-20→07-23 | RLS canónica de `productos`/`pedidos`/`configuracion`/`push_subscriptions`; `normalize_public_pedido()`; `validate_pedido_update()`; grants; `search_path` | VIGENTE (parcial) | Políticas `pedidos_panel_select`, `pedidos_staff_update` y `configuracion_*`, y el trigger `validate_pedido_update_before_update`: no hay otro archivo que los cree. La parte de `productos` es LEGACY. `pedidos_insert_returning_select` la borra `supabase_public_order_rpc.sql`. El cuerpo de `normalize_public_pedido` lo reemplaza `supabase_public_order_rpc.sql`. Re-ejecutarlo hoy falla (`CREATE POLICY` sobre `productos`) y revierte toda la transacción. |
| `supabase_public_order_rpc.sql` | 07-22 | `normalize_public_pedido()` v2, `crear_pedido_publico(6)`, `buscar_pedido_por_folio()` v2, revoca INSERT anónimo en `pedidos` | VIGENTE (parcial) | `buscar_pedido_por_folio` se usa en `src/lib/pedidosPublicos.js`. `normalize_public_pedido` sigue como trigger de `pedidos` (ningún archivo la borra). `crear_pedido_publico` es LEGACY (la borra `007`). |
| `supabase_category_config.sql` | 07-23 | Política `configuracion_public_select` con 3 claves | SUPERADO | Es idéntica a la política de `supabase_security_hardening.sql`, que se modificó en el mismo commit `c692460`. |
| `supabase_catalog_scalability.sql` | 07-23→07-28 | Índices trgm sobre `productos` y vista `catalogo_facetas_publicas` | LEGACY | `007` borra la vista y los índices caen con la tabla. La sustituye `catalog_get_facets` (`005`). |
| `supabase_security_fixes.sql` | 07-27 (contenido previo a 07-20) | Quita SELECT anónimo de `profiles_pending`, `buscar_pedido_por_folio` v1, `check_email_exists` v1, RLS de `productos`/`pedidos`/`configuracion` con `has_role` OR `admins` | SUPERADO | `supabase_security_hardening.sql` borra y recrea todas esas políticas. `buscar_pedido_por_folio` fue redefinida en `supabase_public_order_rpc.sql` y `check_email_exists` en `20260728163857`. No tiene `BEGIN`: re-ejecutarlo dejaría versiones más débiles de las funciones (sin `search_path` ni validación de formato del folio). |
| `supabase_order_idempotency.sql` | 07-27 | `pedidos.idempotency_key` + índice único parcial; `crear_pedido_publico(7)` | VIGENTE (parcial) | `catalog_create_order` (`005`, hoy `_core`) usa `idempotency_key`. Aplicado en remoto como `order_idempotency_canonical_total`. El RPC es LEGACY (`007`). |
| `supabase_productos_mayoreo_migration.sql` | 07-27 | Columnas `es_nuevo`, `precios_mayoreo` y `familia_mayoreo` en `productos` (documenta drift) | LEGACY | `productos` se eliminó. |
| `001_catalog_backup_and_cleanup.sql` | 07-27 | `productos_backup_v1`, `catalog_v1_object_backup` | VIGENTE (prerrequisito; no re-ejecutable) | `20260728172352_import_catalog_v1` exige `productos_backup_v1` con 105 filas. Re-ejecutarlo hace `DROP` del respaldo y falla porque `productos` ya no existe; la transacción lo revierte, pero es frágil. |
| `002_catalog_schema.sql` | 07-27→07-28 | 21 tablas `catalog_*`, `catalog_set_updated_at`, triggers, Realtime | VIGENTE | Es la base de todo `src/services/catalog` y de las 14 migraciones, que solo hacen ALTER, INSERT o UPDATE sobre estas tablas. |
| `003_catalog_constraints_indexes.sql` | 07-27→07-28 | EXCLUDE de escalones, índices, `search_tsv`, triggers anti-ciclo y de política de inventario | VIGENTE | No está en `migrations`. |
| `004_catalog_rls.sql` | 07-27 | RLS de las tablas `catalog_*` | VIGENTE | No está en `migrations`. Ya contiene las políticas SELECT de `009`. |
| `005_catalog_functions.sql` | 07-27 | `catalog_normalize_text`, `catalog_resolve_price`, `catalog_list_cards`, `catalog_get_product_detail`, `catalog_get_facets`, `catalog_search`, `catalog_validate_cart`, `catalog_create_order`, `canonicalize_public_pedido` V2 | VIGENTE | Todas las RPC públicas que llama `src` se definen solo aquí. `20260728160342` renombra `catalog_create_order` a `catalog_create_order_core` y la envuelve. `canonicalize_public_pedido` V2 la borra `007`. |
| `006_catalog_seed.sql` | 07-27 | Sucursales, categorías, colecciones, marcas, gamas, colores, medidas, atributos, alias y 4 productos demo | VIGENTE (prerrequisito) | `20260728172352` y las `normalize_glomex_*` dependen de los slugs de la semilla (`globo-latex-glomex`, `glomex-*`, sucursales). |
| `007_catalog_remove_legacy.sql` | 07-27→07-28 | Elimina `canonicalize_public_pedido`, `crear_pedido_publico`, `catalogo_facetas_publicas` y `productos` (y la saca de Realtime) | VIGENTE (aplicado, no versionado) | `PHASE_7_CLEANUP.md`: aplicado como `remove_legacy_catalog_v1`. Falta en `supabase/migrations/`. |
| `008_catalog_rollback.sql` | 07-27→07-28 | Restaura `productos` desde el respaldo y borra todo `catalog_*` | ROLLBACK/UTILIDAD (obsoleto y peligroso) | Destruiría el catálogo importado y normalizado del 07-28. `CREATE TABLE AS` crea `productos` sin PK y sin RLS. Las políticas V1 que necesitaría ya no aplican. |
| `009_catalog_rls_policy_optimization.sql` | 07-27 | Separa SELECT anon/authenticated en `catalog_*` | SUPERADO | Las políticas son idénticas a las de `004` (los dos archivos cambiaron en el commit `2a9f4ff`). Aplicado en remoto. |
| `010_catalog_bulk_operations.sql` | 07-27 | `catalog_admin_apply_commercial_rows(uuid, jsonb)` (SECURITY INVOKER) | VIGENTE / DUDOSO si está aplicado | La usa `adminBulkRepository`. No aparece en la lista remota de `PHASE_2_REMOTE_DEPLOYMENT.md`. Verificar con Q1/Q3. |
| `011_catalog_glomex_pricing.sql` | 07-27 | Corrige precios y contenido de Glomex sobre el producto demo | SUPERADO (DUDOSO si se aplicó) | `20260728172352` y `normalize_glomex_*` (07-28) borran y reinsertan los `catalog_price_tiers` y presentaciones de esas gamas. No se cambió ningún precio. |

### Objetos usados o referenciados sin definición en el repo
- `public.generar_folio()` y `public.set_updated_at()`: `20260728164200` los endurece y ningún SQL los crea. Probablemente son el DEFAULT de `pedidos.folio` y el trigger `updated_at` de `pedidos`, creados desde el Dashboard.
- `public.check_order_rate_limit()`: `20260728163558` lo referencia. El repo solo define `check_pedido_rate_limit()`.
- Bucket `productos-imagenes` y sus políticas originales ("Lectura pública imágenes productos", etc.): `20260728170416` hace UPDATE/DROP sobre ellos, pero nada los crea. `src` los usa con `storage.from('productos-imagenes')`.
- Historial remoto: los nombres `catalog_v2_00X`, `order_idempotency_canonical_total`, `remove_legacy_catalog_v1` y `catalog_v2_009_*` no tienen archivo en `supabase/migrations/`.
- `api/product-preview.js` consulta `/rest/v1/productos`, una tabla eliminada por `007`. Las vistas previas de `/p/:id` siempre devuelven `null` y caen en el fallback. Es un bug real, fuera del alcance de esta tarea.
- Las RPC y tablas que usa `src` sí están todas definidas en algún archivo: `catalog_create_order`, `catalog_fulfill_order` y `catalog_cancel_order_inventory` en `20260728160342` (la primera envuelve el núcleo de `005`), `buscar_pedido_por_folio` en `supabase_public_order_rpc.sql`, y las demás según la tabla. Las firmas coinciden con `ordersRepository.js` y `pedidosPublicos.js`.

### Consultas de solo lectura que resuelven los DUDOSO (las ejecuta el dueño)
- Q1 `select version, name from supabase_migrations.schema_migrations order by version;`
- Q2 `select tgname, tgfoid::regprocedure from pg_trigger where tgrelid = 'public.pedidos'::regclass and not tgisinternal order by tgname;`
- Q3 `select p.oid::regprocedure, p.prosecdef, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' order by 1;`
- Q4 `select column_name, column_default from information_schema.columns where table_schema = 'public' and table_name = 'pedidos' order by ordinal_position;`
- Q5 `select schemaname, tablename, policyname, roles, cmd from pg_policies where schemaname in ('public', 'storage') order by 1, 2, 3;`
- Q6 `select to_regclass('public.productos'), to_regclass('public.push_subscriptions'), to_regclass('public.productos_backup_v1');` y `select tablename from pg_publication_tables where pubname = 'supabase_realtime';`
- Q7 `select pg_get_functiondef('public.buscar_pedido_por_folio(text)'::regprocedure);` (confirma que la versión vigente es la de `supabase_public_order_rpc.sql`).

- Pruebas: no aplica (tarea solo de lectura; no se cambió lógica). No se corrió `npm test` ni ningún SQL.
- Estado: listo para revisión. La recomendación de consolidación queda pendiente de decisión del dueño.

## 2026-12-04 · [TAREA-022c] Migración RLS para `configuracion.colores_agotados` (solo archivo, NO aplicada)
- Pedido por: Tech Lead
- Archivos: supabase/migrations/20261204120000_configuracion_colores_agotados.sql (nuevo), supabase/tests/catalog-v2/97_configuracion_public_select.sql (nuevo), supabase/tests/catalog-v2/run_all.sh, supabase/tests/catalog-v2/README.md
- Cambio: la migración recrea `configuracion_public_select` (DROP POLICY IF EXISTS y CREATE, en una transacción) para anon y authenticated con las claves `anuncio`, `pedidos_habilitados`, `catalogo_categorias` y `colores_agotados`. No cambia grants: `supabase_category_config.sql` ya otorga SELECT a anon. El test SQL comprueba que anon lee las 4 claves públicas, no lee una clave privada y no puede escribir `colores_agotados`. El harness aplica la migración y el test después de las V2.
- Pruebas: harness SQL → **no ejecutado**. El daemon de Docker no está corriendo (`failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine`). No se ejecutó SQL contra Supabase.
- Estado: listo para revisión. Aplicarla en producción requiere aprobación del dueño.

## 2026-12-04 · [TAREA-006] `api/product-preview.js` al catálogo v2
- Pedido por: Tech Lead
- Archivos: api/product-preview.js, tests/productPreview.test.js
- Cambio: la consulta pasa de `/rest/v1/productos` (eliminada por `007`) a `/rest/v1/catalog_products?slug=eq.<slug>&active=eq.true`, con las columnas slug, name, short_description, description, main_image_url, seo_title, seo_description y active. Lo permite la política `catalog_products_public_select` (anon, `active = true`) de `004`/`009` y su `GRANT SELECT ... TO anon`; no hace falta una política nueva. `mapCatalogProduct()` adapta la fila al formato del constructor de HTML, que no cambió: el id es el slug, porque el catálogo abre productos con `?producto=<slug>` (`publicCatalogModel.js`). Se mantienen el escape de HTML y la detección de crawlers. El precio ya no se publica, porque en v2 vive por presentación con escalones, así que `offers` y `product:price:*` ya no salen.
- Hallazgos: nada en `src` genera hoy links `/p/:id`. `buildProductShareUrl` (`src/utils/productSeo.js`) no tiene llamadas. Los links `/p/<id numérico V1>` antiguos caen en la vista previa genérica con 404. El esquema de `catalog_products` y su RLS no están en `supabase/migrations/`, solo en los SQL de la raíz (TAREA-008).
- Pruebas: `node --test tests/productPreview.test.js tests/coloresPreview.test.js` → 15/15 pasaron. Se agregaron tests de `mapCatalogProduct` y del handler con un `fetch` simulado, que verifican la ruta, `slug=eq.` y `active=eq.true`.
- Estado: listo para revisión.

## 2026-12-04 · [TAREA-023] Vista previa social de links `?colores=`
- Pedido por: Tech Lead
- Archivos: api/colores-preview.js (nuevo), vercel.json, tests/coloresPreview.test.js (nuevo)
- Cambio: un rewrite con `source "/"` y `has` [query `colores` con captura `(?<colores>.+)`, header `user-agent` con la lista de crawlers de `product-preview.js` sin googlebot ni bingbot] apunta a `/api/colores-preview?colores=:colores`. Va después de `/p/:id` y antes del catch-all SPA. La función importa `GAMAS_GLOMEX` de `src/data/coloresGlomex.js`, un ESM sin dependencias que Vercel empaqueta por import relativo, y reutiliza `escapeHtml`/`shouldServePreviewHtml`. Lee `CODIGO[:medida[:cantidad]]`, ignora medida, cantidad, códigos desconocidos y repetidos, y arma og:title "Propuesta de colores · Full Party", og:description "Nombre (Gama), …" truncada a 200 y escapada, og:image con la foto absoluta del primer color válido, og:url `/?colores=…`, meta refresh y un enlace a `/?colores=…#colores`. Si ningún código es válido, usa los textos genéricos del sitio y `/og-image.jpg`. Si llega un navegador, responde 307 a la landing.
- Regex del header: Vercel no documenta si los valores de `has` distinguen mayúsculas ni si aceptan `(?i)`. Por eso se usan clases de caracteres (`[Ww]hats[Aa]pp`…) y `.*(...).*`, que funciona igual con o sin anclaje.
- CSP: no hace falta cambiarla. Los crawlers no aplican CSP, y la página no carga scripts ni recursos externos (sin JS inline; la redirección es una meta refresh).
- Pruebas: `node --test tests/coloresPreview.test.js` → pasó: escape, códigos desconocidos y repetidos, vacío y genérico, truncado, lectura del query como arreglo, y el handler con crawler, navegador y POST. Con node, la regex de `vercel.json` acepta WhatsApp, facebookexternalhit, TelegramBot, Discordbot, LinkedInBot, Slackbot y Twitterbot, y rechaza Safari iPhone, Googlebot y bingbot. No se pudo probar `has` en local, porque Vercel indica que no funciona con `vercel dev`. Falta verificarlo en un preview deploy.
- Estado: listo para revisión.

## 2026-12-04 · [TAREA-007] `INSTALACION.md` al estado actual
- Pedido por: Tech Lead
- Archivos: INSTALACION.md
- Cambio: se reescribió el documento con los requisitos (Node 22, como en el CI), las variables de `.env.example` y las que leen las funciones `api/`, `npm install`/`dev`/`build`/`preview`, `supabase link` + `db push` con la advertencia de los SQL de la raíz no reconciliados (TAREA-008), las pruebas con enlace a `docs/testing.md` y al harness SQL, y el deploy en Vercel. Quedan como "pendiente de confirmar" cómo montar un proyecto nuevo desde cero y cómo asignar el primer admin.
- Pruebas: no aplica (solo documentación).
- Estado: listo para revisión.

## 2026-12-04 · Verificación conjunta (TAREA-022c, 006, 023, 007)
- Pruebas: `npm test` → 191/191 pasaron. `npm run build` → pasó (built in 58.84s; el árbol incluye cambios en curso de otros agentes). `vercel.json` es un JSON válido.

## 2026-12-04 · [TAREA-008] Fase 1: consultas de snapshot del esquema vivo (solo archivos, nada ejecutado contra la base)
- Pedido por: Tech Lead (aprobado por el dueño)
- Archivos: supabase/inspect/schema_snapshot_1_tables.sql (nuevo), supabase/inspect/schema_snapshot_2_functions.sql (nuevo), supabase/inspect/schema_snapshot_3_storage_misc.sql (nuevo), supabase/inspect/README.md (nuevo)
- Cambio: tres consultas SOLO LECTURA. Cada una hace un SELECT sobre `pg_catalog`, `information_schema`, `storage.buckets` y `supabase_migrations` y devuelve una celda JSON (`jsonb_build_object`/`jsonb_agg`), sin DO blocks ni funciones temporales.
  1. Tablas de public: columnas (tipo, default, NULL, identity, generated, grants por columna), constraints con `pg_get_constraintdef`, índices (`indexdef`), RLS activada y forzada, políticas (nombre, permissive, comando, roles, `qual`, `with_check`), grants a anon/authenticated/PUBLIC, ACL completa y triggers con `pg_get_triggerdef`. Además: vistas con definición, secuencias, tipos enum/dominio/compuesto y tablas de las publicaciones (Realtime).
  2. Funciones de public: firma, SECURITY DEFINER, `search_path`, `proconfig`, volatilidad, dueño, ACL (EXECUTE) y `pg_get_functiondef`. Las de extensiones se listan aparte, solo con la firma.
  3. Buckets de storage (`to_jsonb`, resiste cambios de columnas), RLS y políticas de storage, triggers de otros esquemas que llaman funciones de public (`auth.users` → `handle_new_user`), extensiones, ACL del esquema public, default privileges e historial de migraciones. El historial se lee con `query_to_xml` + base64 dentro de un `CASE to_regclass(...)`: si la tabla no existe devuelve `null` en vez de fallar. Se excluye la columna `statements`.
  - Al principio era un solo `schema_snapshot.sql` con las 3 consultas. Se partió en 3 archivos después del aviso del Tech Lead (la CLI con `-f`, PG17), y el archivo combinado, creado en esta misma tarea, se eliminó.
- Pruebas (locales, con Docker; nada contra Supabase):
  - Se reconstruyó el esquema en contenedores efímeros `postgres:15-alpine` y `postgres:17-alpine`: `00_bootstrap.sql`, los SQL V1 de la raíz, `001`–`006`, `009`–`011`, `20260728160342` y `007`, más stubs de `storage.buckets`/`storage.objects` en el scratchpad. Primera corrida: `007` falló con "Falta la migración de ciclo de inventario V2" porque exige `20260728160342`. Se aplicó en ese orden y pasó.
  - Se corrieron las 3 consultas con `PGOPTIONS='-c default_transaction_read_only=on'`. PG 15.18: 3/3 exit 0, con salidas de 111 KB, 96 KB y 1.6 KB. PG 17.10: 3/3 exit 0, con 111 KB, 96 KB y 1.6 KB. Las 6 salidas se parsean como JSON. Resultado: 29 tablas, 27 funciones (36 de extensiones aparte), 6 entradas de publicación y 1 trigger externo (`on_auth_user_created`).
  - Historial de migraciones: sin la tabla da `null`, y con la tabla creada a mano da 2 filas. Un nombre con `& <x>` sale intacto.
  - Los contenedores se borraron al terminar.
- Estado: listo para revisión. La fase 2 (baseline, repair y archivo de la raíz) espera el snapshot vivo y la aprobación del dueño.

## 2026-12-04 · [TAREA-008] Fase 2: baseline del esquema vivo, harness y archivo de SQL histórico
- Pedido por: Tech Lead (pasos 1, 2, 3, 5 y 6 autorizados por el dueño; el repair, borrar respaldos y el seed quedan fuera)
- Archivos:
  - nuevos: supabase/migrations/20261204200000_baseline_live_schema.sql, supabase/legacy/README.md, supabase/inspect/gen_baseline.py, supabase/inspect/compare_snapshots.py, supabase/inspect/migration_history_backup.sql
  - modificados: supabase/inspect/README.md, supabase/tests/catalog-v2/{00_bootstrap.sql, 99_test_cases_b.sql, run_all.sh, README.md}, scripts/backup-catalog-v1.mjs (solo comentarios con la ruta nueva de `001`)
  - movidos con `git mv`: los 25 `*.sql` de la raíz → supabase/legacy/root/ (`008` → `008_catalog_rollback.DO_NOT_RUN.sql`); las 14 migraciones versionadas → supabase/legacy/migrations-pre-baseline/
  - movido con `mv`, porque no estaba versionado: 20261204120000_configuracion_colores_agotados.sql → supabase/legacy/migrations-pre-baseline/
- Comparación del historial (snapshot 3): hay 27 versiones remotas, de 20260727230314 a 20260728232108, y **ninguna coincide** con el timestamp de un archivo local. Las 14 locales tienen equivalente remoto con otro timestamp (por ejemplo, local 20260728160342 = remota 20260728161109). Hay 3 versiones remotas sin archivo (`catalog_v2_010_*` diagnostics/json_null_fix/result_ids). `20261204120000` está aplicada pero no aparece en el historial. Los `supabase_*.sql` nunca se registraron. El mapa completo está en supabase/legacy/README.md.
- Baseline: se generó con `gen_baseline.py` a partir del JSON vivo (sin `db dump` ni acceso a la base). Contiene:
  - extensiones del proyecto en `extensions` (btree_gist, pg_trgm, pgcrypto, unaccent, uuid-ossp);
  - 28 funciones con `pg_get_functiondef`, con `check_function_bodies = false`;
  - 26 tablas con defaults y columnas generadas;
  - constraints (PK/UNIQUE/EXCLUDE/CHECK, después las FK), índices que no respaldan un constraint y 22 triggers, más `on_auth_user_created` en `auth.users`;
  - RLS y 115 políticas;
  - grants exactos: `revoke all` de public/anon/authenticated/service_role y luego los grants en el orden de la ACL viva, para tablas y funciones;
  - la publicación `supabase_realtime` (6 tablas);
  - el bucket `productos-imagenes` y sus 4 políticas de `storage.objects`.

  Quedan fuera a propósito `productos_backup_v1` y `catalog_v1_object_backup`. El baseline refleja el vivo tal cual, defectos incluidos.
- Pruebas:
  - Validación en local con `public.ecr.aws/supabase/postgres:17.6.1.166` y un stub de `storage.buckets/objects` (scratchpad): el baseline se aplica como `postgres` en una sola transacción y termina con exit 0. Se tomaron las 3 consultas de snapshot en modo read-only con `search_path=public` y se compararon con `compare_snapshots.py`.
    - Primera corrida: **23 diferencias**. Todas eran el orden de las entradas de la ACL de tablas; los permisos eran los mismos. El generador ahora respeta el orden del vivo.
    - Segunda corrida, en una base limpia: **TOTAL DIFERENCIAS: 0** (26 tablas, 28 funciones, 115 políticas, 99 índices, 117 constraints, 22 triggers, 6 publicaciones, bucket, 4 políticas de storage y el trigger de auth).
    - Exclusiones de la comparación: las tablas de respaldo, `generated_at`/`server_version`, el historial, las tablas internas de storage, los default privileges de la plataforma, `created_at` del bucket y la versión de las extensiones.
  - Harness `run_all.sh` en `postgres:17-alpine` (bootstrap → `migrations/*.sql` → `006` y `011` como datos demo → 97/98/99): **pasó**, con `══ TODOS LOS CASOS DE PRUEBA + RLS PASARON ══`. K y L0b dan SKIP porque `productos` y `productos_backup_v1` no existen en el baseline. Cambios en las pruebas: guardas `to_regclass` en K y L0b. El bootstrap ahora crea los stubs de `extensions` y `storage`. El harness ya **no corre en PG15**, porque el baseline otorga `MAINTAIN`.
  - `migration_history_backup.sql` en `postgres:17-alpine` read-only, con una tabla de prueba: devolvió 1 fila con `statements` intacto (incluido `<&>`).
  - `npm test` → 194/194 pasaron. `node --check scripts/backup-catalog-v1.mjs` → ok.
  - Todos los contenedores se borraron. No se ejecutó nada contra Supabase.
- Hallazgos del snapshot vivo para Seguridad (el baseline no los corrige):
  - `profiles`: anon y authenticated tienen todos los privilegios, incluido TRUNCATE, que no pasa por RLS.
  - `profiles_pending`: anon tiene INSERT/UPDATE/DELETE/TRUNCATE.
  - Las funciones trigger (`validate_pedido_update`, `normalize_public_pedido`, `catalog_*` de trigger) tienen EXECUTE para anon.
- Estado: listo para revisión. Pendiente de aprobación del dueño: el `migration repair` (comandos en supabase/legacy/README.md), qué hacer con las tablas de respaldo y el seed. Hasta que se haga el repair, nadie debe correr `supabase db push`.

## 2026-12-04 · [TAREA-029] Hardening de grants (migración solo en archivo, NO aplicada)
- Pedido por: Tech Lead (aprobado por el dueño)
- Archivos: supabase/migrations/20261204210000_harden_grants.sql (nuevo), supabase/tests/catalog-v2/96_grants_hardening.sql (nuevo), supabase/tests/catalog-v2/run_all.sh (corre la 96 después de los datos demo), supabase/tests/catalog-v2/README.md
- Revisión de uso real (src/ + RPCs del baseline):
  - `/admin/registro` usa la RPC SD `get_invite_by_token` y `auth.signUp`. El perfil lo crea el trigger SD `handle_new_user`, que también borra la invitación. **anon no necesita grants de tabla.**
  - `profiles` (authenticated): SELECT (`PermissionsContext`, `useUsuarios`) y UPDATE de `role`/`activo`. Nunca INSERT ni DELETE.
  - `profiles_pending` (authenticated): SELECT, upsert `onConflict: email` (INSERT+UPDATE), UPDATE y DELETE (`useInvitarUsuario`, `usePendingInvites`).
  - `pedidos`: no hay INSERT directo en `src` (los pedidos van por `catalog_create_order`). El grant INSERT de authenticated no se tocó; queda como posible ajuste futuro.
- Cambio (solo privilegios, sin RLS ni datos):
  1. `revoke truncate, references, trigger, maintain on all tables in schema public from anon, authenticated`.
  2. `revoke all` a anon en `profiles` y `profiles_pending`.
  3. `revoke insert, delete` a authenticated en `profiles`.
  4. `revoke execute` a public/anon/authenticated en las 11 funciones que devuelven `trigger`.
  5. Default privileges de postgres en public: tablas futuras sin TRUNCATE/REFERENCES/TRIGGER/MAINTAIN para anon y authenticated.

  No cambié el resto de los default privileges (SELECT/INSERT/UPDATE/DELETE en tablas, EXECUTE en funciones) ni los de `supabase_admin`: no es seguro sin revisar cada migración futura, y postgres no puede alterar los de otro rol.
- Pruebas:
  - Harness completo en `postgres:17-alpine` (bootstrap → baseline → harden_grants → datos demo → 96/97/98/99) → **pasó** (exit 0, `TODOS LOS CASOS DE PRUEBA + RLS PASARON`). 96: G1–G7 PASS.
    - Privilegios en el catálogo del sistema.
    - Tabla nueva sin privilegios heredados.
    - anon sin TRUNCATE ni lectura/escritura directa en `profiles` y `profiles_pending`.
    - Invitación por upsert/update/delete del admin, y `get_invite_by_token` como anon.
    - Alta en `auth.users`: perfil `empleado` creado e invitación consumida.
    - Admin edita `role`/`activo`, con `update_profile_timestamp` activo, y no puede INSERT/DELETE/TRUNCATE.
    - `validate_pedido_update` y `set_updated_at` siguen disparándose sin EXECUTE.
  - Control negativo (solo el baseline + 96) → falló como se esperaba con `FAIL G1a: anon conserva privilegios en profiles`.
  - `npm test` → 198/198 pasaron.
  - `npx vite build --outDir <scratchpad>/dist-029` → ok. Con `vite preview` en el puerto 4391 y `E2E_BASE_URL=http://localhost:4391 npm run test:e2e:admin-mock` → 10/10 pasaron (53.2 s). Esos E2E usan Supabase simulado: **no prueban grants reales**.
  - Contenedores y preview detenidos. No se ejecutó nada contra Supabase.
- Estado: listo para revisión. Recomendación para aplicarla: `supabase db push --linked` (primero `--dry-run`), porque aplica y registra la versión en la misma operación.
